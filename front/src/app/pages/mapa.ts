import { AfterViewInit, Component, ElementRef, OnDestroy, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, mensagemErro } from '../core/api.service';
import { NOMES_POI, Oficina, Poi, PontoTrajeto, TipoAlvoAvaliacao, TipoPoi, Trajeto } from '../core/models';
import { AuthService } from '../core/auth.service';
import { DatePipe, DecimalPipe } from '@angular/common';
import { environment } from '../../environments/environment';
import { DistanciaPipe, DuracaoPipe } from '../shared/formatos';
import {
  COR_ROTA, COR_TRAJETO_PERCORRIDO, COR_TRAJETO_RESTANTE, Coord, MapaBiciclo, buscarEndereco, buscarEnderecoPorPosicao, distanciaMetros, novaSessaoDeBusca, precarregarBusca, rotaDeBicicleta,
  sugerirEnderecos,
} from '../shared/mapa';
import { AcompanhamentoRota, EstadoTrajeto, simularPercurso } from '../shared/navegacao';
import { Avaliacoes } from '../shared/avaliacoes';
import { ToastService } from '../shared/toast';


@Component({
  selector: 'app-mapa',
  imports: [FormsModule, DatePipe, DecimalPipe, DistanciaPipe, DuracaoPipe, Avaliacoes, RouterLink],
  template: `
    <section class="section">
      <div class="section-heading">
        <div><span class="eyebrow">SEU PRÓXIMO CAMINHO</span><h2>Para onde vamos <em>pedalar hoje?</em></h2></div>
        <p>Mapa, endereços e rotas de bicicleta do Google. Os pontos de apoio vêm da API do Biciclo.</p>
      </div>
      <div class="route-layout">
        <div class="route-panel">
          <form (ngSubmit)="tracar()">
            <label for="origem">Ponto de partida</label>
            <input id="origem" name="origem" [ngModel]="origem()" (ngModelChange)="digitarOrigem($event)" placeholder="Ex.: Beira-Mar Norte"
                   list="sugestoes-origem" autocomplete="off" required />
            <datalist id="sugestoes-origem">@for (s of sugestoesOrigem(); track $index) { <option [value]="s"></option> }</datalist>
            <button type="button" class="link usar-local" (click)="usarMinhaLocalizacao()" [disabled]="localizando()">
              📍 {{ localizando() ? 'Buscando sua localização...' : 'Usar minha localização' }}
            </button>
            <small class="dica-mapa">ou clique no mapa para escolher a partida</small>
            <label for="destino">Destino</label>
            <input id="destino" name="destino" [ngModel]="destino" (ngModelChange)="digitarDestino($event)" placeholder="Ex.: Lagoa da Conceição"
                   list="sugestoes-destino" autocomplete="off" required />
            <datalist id="sugestoes-destino">@for (s of sugestoesDestino(); track $index) { <option [value]="s"></option> }</datalist>
            <button class="button button-primary full" [disabled]="carregando()">
              {{ carregando() ? 'Buscando...' : 'Traçar rota' }} <span>→</span>
            </button>
          </form>
          @if (rota(); as r) {
            <div class="painel-rota">
              @if (emTrajeto()) {
                <div class="trajeto-topo">
                  <span class="eyebrow"><span class="live-dot"></span>{{ simulando() ? 'SIMULAÇÃO' : 'AO VIVO' }}</span>
                  @if (trajeto()?.foraDaRota) { <span class="selo" data-status="PENDENTE">Fora da rota</span> }
                </div>
                @if (trajeto(); as t) {
                  <div class="velocimetro" aria-live="polite">
                    <strong>{{ t.velocidade | number: '1.1-1' }}</strong><small>km/h agora</small>
                  </div>
                  <div class="metricas">
                    <div><strong>{{ t.restante | distancia }}</strong><small>faltam</small></div>
                    <div><strong>{{ t.tempoRestante | duracao }}</strong><small>tempo restante</small></div>
                    <div><strong>{{ t.chegada | date: 'HH:mm' }}</strong><small>chegada prevista</small></div>
                    <div><strong>{{ t.media | number: '1.1-1' }} km/h</strong><small>velocidade média</small></div>
                    <div><strong>{{ t.percorrido | distancia }}</strong><small>percorrido</small></div>
                    <div><strong>{{ t.decorrido | duracao }}</strong><small>em trajeto</small></div>
                  </div>
                } @else {
                  <p class="form-note">Aguardando o sinal do GPS...</p>
                }
                <button type="button" class="button button-laranja full" (click)="finalizarTrajeto()">
                  {{ valePontos() ? 'Encerrar e ganhar pontos' : 'Encerrar trajeto' }} <span>■</span>
                </button>
                <button type="button" class="link cancelar-trajeto" (click)="encerrarTrajeto()">Cancelar sem salvar</button>
              } @else {
                @if (resultado(); as res) {
                  <div class="cartao resultado" [class.rejeitado]="res.statusAnalise === 'REJEITADO'">
                    <strong>{{ res.statusAnalise === 'APROVADO' ? '+' + res.pontosGanhos + ' pontos!' : 'Trajeto rejeitado' }}</strong>
                    <small>{{ res.distanciaMetros | distancia }} · {{ res.velocidadeMedia | number: '1.0-1' }} km/h ·
                      <a class="link" routerLink="/meus-trajetos">ver meus trajetos</a></small>
                  </div>
                }
                <div class="metricas tres">
                  <div><strong>{{ r.distancia | distancia }}</strong><small>distância</small></div>
                  <div><strong>{{ r.duracao | duracao }}</strong><small>tempo médio de bike</small></div>
                  <div><strong>{{ chegadaPrevista(r.duracao) | date: 'HH:mm' }}</strong><small>chegada saindo agora</small></div>
                </div>
                @if (r.linhaReta) {
                  <p class="form-note">Linha reta: o Google não encontrou rota de bicicleta entre esses pontos.</p>
                } @else {
                  <p class="form-note">Tempo do Google para bicicleta (média de {{ r.distancia / r.duracao * 3.6 | number: '1.0-0' }} km/h).</p>
                  <button type="button" class="button button-primary full" (click)="iniciarTrajeto()">Iniciar trajeto <span>→</span></button>
                  @if (simulacao) {
                    <button type="button" class="button button-ghost full" (click)="simularTrajeto()">Simular trajeto (teste em sala)</button>
                  }
                  @if (valePontos()) {
                    <p class="form-note">🏆 Cada km aprovado vale 10 pontos. Os pontos são enviados quando você encerra ou chega.</p>
                  } @else if (!auth.logado()) {
                    <p class="form-note"><a class="link" routerLink="/entrar" [queryParams]="{ voltar: '/mapa' }">Entre como ciclista</a> para ganhar pontos pedalando.</p>
                  }
                }
              }
            </div>
          }
          @if (msg()) { <p class="form-note">{{ msg() }}</p> }

          <label>Pontos de apoio</label>
          <div class="chips">
            @for (t of tipos; track t) {
              <button type="button" [class.ativo]="filtro().has(t)" (click)="alternar(t)">{{ nomesPoi[t] }}</button>
            }
          </div>
          <button type="button" class="button button-ghost full" (click)="carregarPois()">Buscar pontos nesta área</button>
          <p class="form-note">{{ pois().length }} ponto(s) num raio de 5 km do centro do mapa. Clique num ponto para ver e dar avaliações.</p>

          @if (selecionado(); as sel) {
            <app-avaliacoes [alvoTipo]="sel.tipo" [alvoId]="sel.id" [titulo]="sel.titulo" (fechar)="selecionado.set(null)" />
          }

          @if (auth.logado() && oficinasDisponivel()) {
            <button type="button" class="button button-ghost full" (click)="carregarOficinas()">Oficinas de bicicleta por perto</button>
            @if (oficinas().length) {
              <ul class="oficinas">
                @for (o of oficinas(); track o.placeId) {
                  <li>
                    <a [href]="o.googleMapsUrl" target="_blank" rel="noopener"><strong>{{ o.nome }}</strong></a>
                    <small>{{ o.endereco }}</small>
                    <button type="button" class="link" (click)="selecionar('OFICINA', o.placeId, o.nome)">Avaliações no Biciclo</button>
                    <small>
                      @if (o.nota) { ★ {{ o.nota | number: '1.1-1' }} ({{ o.totalAvaliacoes ?? 0 }}) · }
                      @if (o.abertoAgora === true) { Aberta agora } @else if (o.abertoAgora === false) { Fechada agora }
                    </small>
                  </li>
                }
              </ul>
              <p class="atribuicao-google">Dados: Google Maps</p>
            }
          }
        </div>
        <div class="map-wrap"><div #mapa class="mapa"></div></div>
      </div>
    </section>

    @if (ajudaLocal(); as motivo) {
      <div class="modal-fundo" (click)="fecharAjudaLocal()">
        <div class="cartao modal" role="dialog" aria-modal="true" aria-labelledby="titulo-local" (click)="$event.stopPropagation()">
          <h3 id="titulo-local">📍 Libere sua localização</h3>
          @if (aindaBloqueado()) {
            <p class="aviso" role="alert">Ainda está bloqueado. Confira os passos abaixo e tente de novo.</p>
          }
          @if (motivo === 'sistema') {
            <p class="muted">O site já tem permissão, mas o <b>computador</b> está bloqueando a localização para o navegador.</p>
            <ol>
              <li><b>Windows:</b> abra Configurações → Privacidade e segurança → <b>Localização</b>.</li>
              <li>Ligue <b>Serviços de localização</b> e <b>Permitir que os aplicativos acessem sua localização</b>
                (e também <b>Permitir que aplicativos da área de trabalho acessem</b>).</li>
              <li><b>Mac:</b> Ajustes do Sistema → Privacidade e Segurança → Serviços de Localização → ative para o navegador.</li>
            </ol>
          } @else {
            <p class="muted">O navegador está bloqueando a localização para este site. Por segurança, só você pode liberar:</p>
            <ol>
              <li>Clique no ícone à esquerda do endereço do site (<b>ⓘ</b> ou <b>cadeado</b>), na barra do navegador.</li>
              <li>Em <b>Localização</b>, escolha <b>Permitir</b> (ou clique em <b>Redefinir permissão</b>).</li>
              <li>Pronto: assim que liberar, o endereço aparece sozinho no ponto de partida.</li>
            </ol>
          }
          <p class="form-note">Se mesmo assim não preencher, recarregue a página e tente de novo. No celular, confira se o GPS está ligado.
            <b>Enquanto isso, você pode clicar no mapa para escolher a partida.</b></p>
          <button type="button" class="button button-primary full" (click)="tentarDeNovo()" [disabled]="localizando()">
            {{ localizando() ? 'Verificando...' : 'Já liberei, tentar de novo' }} <span>→</span>
          </button>
          <button type="button" class="button button-ghost full" (click)="fecharAjudaLocal()">Agora não</button>
        </div>
      </div>
    }
  `,
})
export class Mapa implements AfterViewInit, OnDestroy {
  private toast = inject(ToastService);
  private api = inject(ApiService);
  protected auth = inject(AuthService);
  private el = viewChild.required<ElementRef<HTMLElement>>('mapa');
  private mapa: MapaBiciclo | null = null;
  private camadaPois: google.maps.marker.AdvancedMarkerElement[] = [];
  private camadaOficinas: google.maps.marker.AdvancedMarkerElement[] = [];
  private camadaRota: (google.maps.marker.AdvancedMarkerElement | google.maps.Polyline)[] = [];

  protected nomesPoi = NOMES_POI;
  protected tipos = Object.keys(NOMES_POI) as TipoPoi[];
  protected filtro = signal(new Set<TipoPoi>(this.tipos));
  protected pois = signal<Poi[]>([]);
  /** Fica false se a API responder 503 (sem chave do Google Places configurada). */
  protected oficinasDisponivel = signal(true);
  /** Resultados do Google ficam só na memória da tela (termos do Google: não guardar). */
  protected oficinas = signal<Oficina[]>([]);
  protected origem = signal('');
  /** Preenchida pelo botão "Usar minha localização"; vale como partida enquanto o texto não for editado. */
  protected minhaPosicao = signal<Coord | null>(null);
  protected localizando = signal(false);
  /** Janela com o passo a passo para liberar a localização (quando o navegador está bloqueando). */
  protected ajudaLocal = signal<'site' | 'sistema' | null>(null);
  /** Mostra "Ainda está bloqueado" quando o "Já liberei" não resolveu. */
  protected aindaBloqueado = signal(false);
  private permissaoLocal: PermissionStatus | null = null;
  /** true depois de um bloqueio: quando a pessoa liberar no navegador, a posição é buscada sozinha. */
  private esperandoPermissao = false;
  private marcadorEu: google.maps.marker.AdvancedMarkerElement | null = null;
  protected destino = '';
  /** Sugestões do Google enquanto digita (Places Autocomplete). */
  protected sugestoesOrigem = signal<string[]>([]);
  protected sugestoesDestino = signal<string[]>([]);
  private sessaoBusca?: google.maps.places.AutocompleteSessionToken;

  /** Trajeto em andamento (velocidade e tempo em tempo real). */
  protected emTrajeto = signal(false);
  protected trajeto = signal<EstadoTrajeto | null>(null);
  protected simulando = signal(false);
  protected simulacao = environment.permitirSimulacao;
  private linhaRota: Coord[] = [];
  private polilinhasRota: google.maps.Polyline[] = [];
  private acompanhamento?: AcompanhamentoRota;
  private watchTrajeto?: number;
  private timerSimulacao?: ReturnType<typeof setInterval>;
  private marcadorTrajeto: google.maps.marker.AdvancedMarkerElement | null = null;
  /** Caminho real já percorrido (laranja), desenhado conforme o GPS avança. */
  private linhaPercorrida: google.maps.Polyline | null = null;
  private avisouGpsFraco = false;
  /** Pontos do GPS gravados para a API (só para o ciclista logado). */
  private pontosGravados: PontoTrajeto[] = [];
  protected resultado = signal<Trajeto | null>(null);
  protected valePontos = () => this.auth.role() === 'CYCLIST';
  private esperaSugestao?: ReturnType<typeof setTimeout>;
  protected carregando = signal(false);
  protected msg = signal('');
  /** Ponto ou oficina com o painel de avaliações aberto. */
  protected selecionado = signal<{ tipo: TipoAlvoAvaliacao; id: string; titulo: string } | null>(null);
  protected rota = signal<{ distancia: number; duracao: number; linhaReta: boolean } | null>(null);

  async ngAfterViewInit() {
    precarregarBusca();
    this.mapa = await MapaBiciclo.criar(this.el().nativeElement);
    // Plano B da localização: clicar no mapa escolhe o ponto de partida.
    this.mapa?.aoClicar((p) => this.definirPartida(p, 'mapa'));
    this.carregarPois();
  }

  ngOnDestroy() {
    this.pararAcompanhamento();
    if (this.permissaoLocal) this.permissaoLocal.onchange = null;
    this.mapa?.destruir();
    this.mapa = null;
  }

  private centro(): Coord {
    return this.mapa?.centro() ?? this.minhaPosicao() ?? { lat: environment.centro.latitude, lng: environment.centro.longitude };
  }

  async carregarPois() {
    const c = this.centro();
    try {
      this.pois.set(await firstValueFrom(this.api.poisProximos(c.lat, c.lng, 5000)));
      this.desenharPois();
    } catch (e) {
      this.msg.set(mensagemErro(e));
    }
  }

  async carregarOficinas() {
    const c = this.centro();
    try {
      const lista = await firstValueFrom(this.api.oficinasProximas(c.lat, c.lng, 3000));
      this.oficinas.set(lista);
      if (!lista.length) this.msg.set('Nenhuma oficina encontrada nesta área.');
      if (this.mapa) {
        this.mapa.limpar(this.camadaOficinas);
        for (const o of lista) {
          this.camadaOficinas.push(this.mapa.marcador({ lat: o.latitude, lng: o.longitude }, '🔧', '#f0773a', {
            titulo: o.nome,
            popup: `${o.nome}${o.endereco ? '\n' + o.endereco : ''}`,
            aoClicar: () => this.selecionar('OFICINA', o.placeId, o.nome),
          }));
        }
      }
    } catch (e) {
      if ((e as { status?: number }).status === 503) this.oficinasDisponivel.set(false);
      else this.msg.set(mensagemErro(e));
    }
  }

  selecionar(tipo: TipoAlvoAvaliacao, id: string, titulo: string) {
    this.selecionado.set({ tipo, id, titulo });
  }

  digitarOrigem(texto: string) {
    this.origem.set(texto);
    this.minhaPosicao.set(null); // digitou outro endereço: deixa de usar o GPS
    this.sugerir(texto, this.sugestoesOrigem);
  }

  digitarDestino(texto: string) {
    this.destino = texto;
    this.sugerir(texto, this.sugestoesDestino);
  }

  /** Busca sugestões no Google 300 ms depois da última tecla (evita uma chamada por letra). */
  private sugerir(texto: string, alvo: ReturnType<typeof signal<string[]>>) {
    clearTimeout(this.esperaSugestao);
    if (alvo().includes(texto)) return; // escolheu uma sugestão da lista
    this.esperaSugestao = setTimeout(async () => {
      this.sessaoBusca ??= await novaSessaoDeBusca().catch(() => undefined);
      alvo.set(await sugerirEnderecos(texto, this.sessaoBusca));
    }, 300);
  }

  /**
   * Pega a posição pelo GPS do navegador (só funciona em localhost ou HTTPS) e escreve o endereço no
   * ponto de partida. Se o navegador estiver bloqueando, mostra como liberar a cada clique: depois de
   * negada, nenhum site consegue fazer o navegador perguntar de novo; só a pessoa pode liberar.
   */
  async usarMinhaLocalizacao() {
    if (!('geolocation' in navigator)) {
      this.toast.mostrar('erro', 'Localização indisponível', 'Este navegador não informa a localização.');
      return;
    }
    this.msg.set('');
    if ((await this.estadoPermissao()) === 'denied') {
      this.mostrarAjudaLocal('site');
      return;
    }
    this.pedirPosicao(); // se ainda não foi decidido, o navegador pergunta agora
  }

  /** "Já liberei": tenta de novo com a janela aberta; se der certo ela fecha, senão avisa que continua bloqueado. */
  async tentarDeNovo() {
    this.aindaBloqueado.set(false);
    if ((await this.estadoPermissao()) === 'denied') {
      this.mostrarAjudaLocal('site', true);
      return;
    }
    this.pedirPosicao(true);
  }

  fecharAjudaLocal() {
    this.ajudaLocal.set(null);
    this.aindaBloqueado.set(false);
  }

  /** motivo 'sistema' = o site tem permissão, mas o Windows/Mac bloqueia a localização do navegador. */
  private mostrarAjudaLocal(motivo: 'site' | 'sistema', repetiu = false) {
    this.esperandoPermissao = motivo === 'site';
    this.ajudaLocal.set(motivo);
    this.aindaBloqueado.set(repetiu);
    this.toast.mostrar('erro', 'Localização bloqueada', motivo === 'site'
      ? 'O navegador está bloqueando a localização deste site.'
      : 'A localização está desligada no computador.');
  }

  /** Estado da permissão ('granted' | 'prompt' | 'denied'), ou null se o navegador não informa. */
  private async estadoPermissao(): Promise<PermissionState | null> {
    try {
      if (!this.permissaoLocal) {
        this.permissaoLocal = await navigator.permissions.query({ name: 'geolocation' });
        // Quando a pessoa libera (ou redefine) a permissão, tenta de novo sem precisar clicar.
        this.permissaoLocal.onchange = () => {
          if (this.esperandoPermissao && this.permissaoLocal?.state !== 'denied') {
            this.esperandoPermissao = false;
            this.fecharAjudaLocal();
            this.pedirPosicao();
          }
        };
      }
      return this.permissaoLocal.state;
    } catch {
      return null; // sem Permissions API (ex.: Safari antigo): pede direto
    }
  }

  private pedirPosicao(repetiu = false) {
    this.localizando.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.fecharAjudaLocal();
        this.definirPartida({ lat: pos.coords.latitude, lng: pos.coords.longitude }, 'gps');
      },
      (erro) => {
        this.localizando.set(false);
        if (erro.code === erro.PERMISSION_DENIED) {
          // O navegador não está bloqueando o site e mesmo assim negou: quem bloqueia é o sistema
          // (ex.: localização do Windows desligada). Se a pessoa clicou em "Bloquear", o estado vira 'denied'.
          const site = !this.permissaoLocal || this.permissaoLocal.state === 'denied';
          this.mostrarAjudaLocal(site ? 'site' : 'sistema', repetiu);
        } else {
          if (this.ajudaLocal()) this.aindaBloqueado.set(true);
          this.toast.mostrar('erro', 'Não foi possível obter sua localização', 'Confira se o GPS está ligado e tente de novo.');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }

  /**
   * Usa uma coordenada como ponto de partida (do GPS ou de um clique no mapa): marca no mapa
   * e escreve no campo o endereço encontrado pela geocodificação reversa.
   */
  private definirPartida(p: Coord, de: 'gps' | 'mapa') {
    this.minhaPosicao.set(p);
    this.localizando.set(true);
    if (this.mapa) {
      if (this.marcadorEu) this.marcadorEu.map = null;
      this.marcadorEu = de === 'gps' ? this.mapa.marcador(p, '●', '#1a73e8') : this.mapa.marcador(p, '○', '#2f9a4a');
      if (de === 'gps') {
        this.mapa.centralizar(p, 15);
        this.carregarPois();
      }
    }
    buscarEnderecoPorPosicao(p.lat, p.lng).then((endereco) => {
      if (this.minhaPosicao() !== p) return; // a pessoa escolheu outra partida enquanto isso
      const texto = endereco ?? `${de === 'gps' ? 'Minha localização' : 'Ponto no mapa'} (${p.lat.toFixed(5)}, ${p.lng.toFixed(5)})`;
      this.origem.set(texto);
      this.localizando.set(false);
      this.toast.mostrar('sucesso', de === 'gps' ? 'Localização liberada' : 'Ponto de partida definido', `Partida: ${texto}`);
    });
  }

  protected chegadaPrevista(segundos: number) {
    return new Date(Date.now() + segundos * 1000);
  }

  /** Começa a acompanhar o trajeto pelo GPS: velocidade, média, quanto falta e chegada, ao vivo. */
  async iniciarTrajeto() {
    if (!('geolocation' in navigator)) {
      this.toast.mostrar('erro', 'Localização indisponível', 'Este navegador não informa a localização.');
      return;
    }
    if ((await this.estadoPermissao()) === 'denied') {
      this.mostrarAjudaLocal('site');
      return;
    }
    this.comecarTrajeto(false);
    this.watchTrajeto = navigator.geolocation.watchPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (pos.coords.accuracy <= 50) this.gravarPonto(p, pos.timestamp); // ignora leituras muito imprecisas
        this.aplicarPosicao(p, pos.timestamp, pos.coords.speed);
      },
      (erro) => {
        if (erro.code === erro.PERMISSION_DENIED) {
          this.encerrarTrajeto();
          const site = !this.permissaoLocal || this.permissaoLocal.state === 'denied';
          this.mostrarAjudaLocal(site ? 'site' : 'sistema');
        } else if (!this.avisouGpsFraco) {
          this.avisouGpsFraco = true; // avisa uma vez por trajeto
          this.toast.mostrar('info', 'Sinal de GPS fraco', 'Continuamos tentando. Fique em um lugar aberto.');
        }
      },
      { enableHighAccuracy: true, maximumAge: 0 },
    );
    this.toast.mostrar('info', 'Trajeto iniciado', 'A velocidade e o tempo atualizam enquanto você se move.');
  }

  /** Anda pela rota com posições falsas (10 s por passo), para testar sem sair pedalando. */
  simularTrajeto() {
    this.comecarTrajeto(true);
    const passos = simularPercurso(this.linhaRota, 10);
    this.timerSimulacao = setInterval(() => {
      const n = passos.next();
      if (n.done) this.finalizarTrajeto();
      else {
        this.gravarPonto(n.value.p, n.value.t);
        this.aplicarPosicao(n.value.p, n.value.t, n.value.velocidadeMs);
      }
    }, 700);
  }

  private comecarTrajeto(simulado: boolean) {
    this.pararAcompanhamento();
    const r = this.rota();
    const velocidadePrevista = r && r.duracao > 0 ? r.distancia / r.duracao : 15 / 3.6;
    this.acompanhamento = new AcompanhamentoRota(this.linhaRota, velocidadePrevista);
    this.trajeto.set(null);
    this.avisouGpsFraco = false;
    this.pontosGravados = [];
    this.resultado.set(null);
    this.simulando.set(simulado);
    this.emTrajeto.set(true);
    // Em trajeto, a rota troca de cor: o que falta em azul, o percorrido em laranja.
    this.polilinhasRota[1]?.setOptions({ strokeColor: COR_TRAJETO_RESTANTE });
    if (this.mapa) this.linhaPercorrida = this.mapa.linha([], COR_TRAJETO_PERCORRIDO, 7, 4);
  }

  private aplicarPosicao(p: Coord, t: number, velocidadeMs: number | null) {
    if (!this.acompanhamento) return;
    const e = this.acompanhamento.atualizar(p, t, velocidadeMs);
    this.trajeto.set(e);
    if (this.mapa) {
      this.marcadorTrajeto = this.mapa.mover(this.marcadorTrajeto, p, '🚴', '#1e6fd9');
      this.polilinhasRota.forEach((l) => l.setPath(e.linhaRestante)); // a linha encurta conforme avança
      this.linhaPercorrida?.getPath().push(new google.maps.LatLng(p));
      this.mapa.centralizar(p);
    }
    if (e.chegou) {
      this.toast.mostrar('sucesso', 'Você chegou! 🎉',
        `${new DistanciaPipe().transform(e.percorrido)} em ${new DuracaoPipe().transform(e.decorrido)}, média de ${e.media.toFixed(1).replace('.', ',')} km/h.`);
      this.finalizarTrajeto();
    }
  }

  /** A API aceita no máximo 5000 pontos: guarda 1 a cada 3 s (≈ 4 h de pedal). */
  private gravarPonto(p: Coord, t: number) {
    if (!this.valePontos() || this.pontosGravados.length >= 5000) return;
    const ultimo = this.pontosGravados.at(-1);
    if (ultimo && t - Date.parse(ultimo.timestamp) < 3000) return;
    this.pontosGravados.push({ latitude: p.lat, longitude: p.lng, timestamp: new Date(t).toISOString() });
  }

  /** Encerra o trajeto e, se for ciclista, envia para a API ganhar os pontos. */
  async finalizarTrajeto() {
    const pontos = this.pontosGravados;
    const simulado = this.simulando();
    this.encerrarTrajeto();
    if (!this.valePontos()) return;
    if (pontos.length < 2) {
      this.toast.mostrar('info', 'Trajeto curto demais', 'Pedale um pouco mais para valer pontos.');
      return;
    }
    // Na simulação o relógio anda 10 s por passo: desloca os horários para o trajeto terminar agora.
    const envio = simulado ? moverParaAgora(pontos) : pontos;
    try {
      const r = await firstValueFrom(this.api.registrarTrajeto(envio));
      this.resultado.set(r);
      if (r.statusAnalise === 'APROVADO') this.toast.mostrar('sucesso', `+${r.pontosGanhos} pontos!`, 'Trajeto aprovado. Veja em Meus trajetos.');
      else this.toast.mostrar('erro', 'Trajeto rejeitado', 'Precisa de pelo menos 200 m e média abaixo de 60 km/h.');
    } catch (e) {
      this.toast.mostrar('erro', 'Não foi possível enviar o trajeto', mensagemErro(e));
    }
  }

  /** Para o acompanhamento sem enviar nada (cancelar ou traçar outra rota). */
  encerrarTrajeto() {
    this.pararAcompanhamento();
    this.emTrajeto.set(false);
    this.trajeto.set(null);
    this.polilinhasRota.forEach((l) => l.setPath(this.linhaRota));
    this.polilinhasRota[1]?.setOptions({ strokeColor: COR_ROTA });
    if (this.marcadorTrajeto) this.marcadorTrajeto.map = null;
    if (this.linhaPercorrida && this.mapa) this.mapa.limpar([this.linhaPercorrida]);
    this.linhaPercorrida = null;
  }

  private pararAcompanhamento() {
    if (this.watchTrajeto !== undefined) navigator.geolocation.clearWatch(this.watchTrajeto);
    clearInterval(this.timerSimulacao);
    this.watchTrajeto = undefined;
    this.timerSimulacao = undefined;
    this.acompanhamento = undefined;
  }

  alternar(t: TipoPoi) {
    const s = new Set(this.filtro());
    s.has(t) ? s.delete(t) : s.add(t);
    this.filtro.set(s);
    this.desenharPois();
  }

  private desenharPois() {
    if (!this.mapa) return;
    this.mapa.limpar(this.camadaPois);
    for (const p of this.pois().filter((p) => this.filtro().has(p.tipo))) {
      const cap = p.capacidade ? `\nCapacidade: ${p.capacidade}` : '';
      this.camadaPois.push(this.mapa.marcadorPoi({ lat: p.latitude, lng: p.longitude }, p.tipo, {
        titulo: p.descricao,
        popup: `${NOMES_POI[p.tipo]}\n${p.descricao}${cap}`,
        aoClicar: () => this.selecionar('POI', p.id, p.descricao),
      }));
    }
  }

  async tracar() {
    this.encerrarTrajeto();
    this.carregando.set(true);
    this.msg.set('');
    this.rota.set(null);
    try {
      const eu = this.minhaPosicao();
      const [a, b] = await Promise.all([
        eu ? Promise.resolve({ lat: eu.lat, lon: eu.lng, nome: this.origem() }) : buscarEndereco(this.origem()),
        buscarEndereco(this.destino),
      ]);
      this.sessaoBusca = undefined; // a busca terminou: a próxima digitação é outra sessão no Google
      if (!a || !b) {
        this.msg.set(`O Google não encontrou ${!a ? 'a partida' : 'o destino'}. Tente escrever de outro jeito ou escolha uma sugestão.`);
        return;
      }
      const pa = { lat: a.lat, lng: a.lon }, pb = { lat: b.lat, lng: b.lon };
      let linha: Coord[];
      try {
        const rota = await rotaDeBicicleta(pa, pb);
        if (!rota) throw new Error('sem rota');
        linha = rota.linha;
        this.rota.set({ distancia: rota.distancia, duracao: rota.duracao, linhaReta: false });
      } catch {
        linha = [pa, pb];
        const d = distanciaMetros(pa, pb);
        this.rota.set({ distancia: d, duracao: d / (15 / 3.6), linhaReta: true }); // 15 km/h
      }
      this.linhaRota = linha;
      if (this.mapa) {
        this.mapa.limpar(this.camadaRota);
        this.polilinhasRota = this.mapa.linhaRota(linha);
        this.camadaRota.push(
          ...this.polilinhasRota,
          this.mapa.marcador(pa, '○', '#2f9a4a', { popup: a.nome }),
          this.mapa.marcador(pb, '⌖', '#f0773a', { popup: b.nome }),
        );
        this.mapa.enquadrar(linha);
      }
      this.carregarPois();
    } catch {
      this.msg.set('Falha ao buscar endereços no Google. Verifique a internet.');
    } finally {
      this.carregando.set(false);
    }
  }
}

/** Desloca os horários dos pontos para o último ser "agora" (a API não aceita horários no futuro). */
function moverParaAgora(pontos: PontoTrajeto[]): PontoTrajeto[] {
  const atraso = Date.parse(pontos[pontos.length - 1].timestamp) - (Date.now() - 1000);
  return pontos.map((p) => ({ ...p, timestamp: new Date(Date.parse(p.timestamp) - atraso).toISOString() }));
}
