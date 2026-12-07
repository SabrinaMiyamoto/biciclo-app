import { AfterViewInit, Component, ElementRef, OnDestroy, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ApiService, mensagemErro } from '../core/api.service';
import { NOMES_POI, Oficina, Poi, TipoAlvoAvaliacao, TipoPoi } from '../core/models';
import { AuthService } from '../core/auth.service';
import { DecimalPipe } from '@angular/common';
import { environment } from '../../environments/environment';
import { DistanciaPipe, DuracaoPipe } from '../shared/formatos';
import { Coord, MapaBiciclo, buscarEndereco, distanciaMetros, limpar } from '../shared/mapa';
import { Avaliacoes } from '../shared/avaliacoes';

/**
 * Rota de bicicleta pelo servidor público do FOSSGIS (o mesmo usado no openstreetmap.org),
 * gratuito e sem chave. É um serviço de demonstração: pode ficar lento ou fora do ar.
 */
const ROTEADOR = 'https://routing.openstreetmap.de/routed-bike/route/v1/driving';

@Component({
  selector: 'app-mapa',
  imports: [FormsModule, DecimalPipe, DistanciaPipe, DuracaoPipe, Avaliacoes],
  template: `
    <section class="section">
      <div class="section-heading">
        <div><span class="eyebrow">SEU PRÓXIMO CAMINHO</span><h2>Para onde vamos <em>pedalar hoje?</em></h2></div>
        <p>Mapa do Google. Os pontos de apoio vêm da API do Biciclo e os endereços do OpenStreetMap.</p>
      </div>
      <div class="route-layout">
        <div class="route-panel">
          <form (ngSubmit)="tracar()">
            <label for="origem">Ponto de partida</label>
            <input id="origem" name="origem" [ngModel]="origem" (ngModelChange)="digitarOrigem($event)" placeholder="Ex.: Beira-Mar Norte" required />
            <button type="button" class="link usar-local" (click)="usarMinhaLocalizacao()" [disabled]="localizando()">
              📍 {{ localizando() ? 'Buscando sua localização...' : 'Usar minha localização' }}
            </button>
            <label for="destino">Destino</label>
            <input id="destino" name="destino" [(ngModel)]="destino" placeholder="Ex.: Lagoa da Conceição" required />
            <button class="button button-primary full" [disabled]="carregando()">
              {{ carregando() ? 'Buscando...' : 'Traçar rota' }} <span>→</span>
            </button>
          </form>
          @if (rota(); as r) {
            <p class="resumo-rota"><strong>{{ r.distancia | distancia }}</strong> · cerca de {{ r.duracao | duracao }}
              @if (r.linhaReta) { <br /><small>Linha reta: o roteador de bicicleta não respondeu.</small> }
            </p>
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
  `,
})
export class Mapa implements AfterViewInit, OnDestroy {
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
  protected origem = '';
  /** Preenchida pelo botão "Usar minha localização"; vale como partida enquanto o texto não for editado. */
  protected minhaPosicao = signal<Coord | null>(null);
  protected localizando = signal(false);
  private marcadorEu: google.maps.marker.AdvancedMarkerElement | null = null;
  protected destino = '';
  protected carregando = signal(false);
  protected msg = signal('');
  /** Ponto ou oficina com o painel de avaliações aberto. */
  protected selecionado = signal<{ tipo: TipoAlvoAvaliacao; id: string; titulo: string } | null>(null);
  protected rota = signal<{ distancia: number; duracao: number; linhaReta: boolean } | null>(null);

  async ngAfterViewInit() {
    this.mapa = await MapaBiciclo.criar(this.el().nativeElement);
    this.carregarPois();
  }

  ngOnDestroy() {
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
        limpar(this.camadaOficinas);
        for (const o of lista) {
          this.camadaOficinas.push(this.mapa.marcador({ lat: o.latitude, lng: o.longitude }, '🔧', '#c77b45', {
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
    this.origem = texto;
    this.minhaPosicao.set(null); // digitou outro endereço: deixa de usar o GPS
  }

  /** Pega a posição pelo GPS do navegador (só funciona em localhost ou HTTPS). */
  usarMinhaLocalizacao() {
    if (!('geolocation' in navigator)) {
      this.msg.set('Este navegador não informa a localização.');
      return;
    }
    this.localizando.set(true);
    this.msg.set('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        this.minhaPosicao.set(p);
        this.origem = 'Minha localização';
        this.localizando.set(false);
        if (this.mapa) {
          this.marcadorEu = this.mapa.mover(this.marcadorEu, p, '●', '#1a73e8');
          this.mapa.centralizar(p, 15);
        }
        this.carregarPois();
      },
      (erro) => {
        this.localizando.set(false);
        this.msg.set(
          erro.code === erro.PERMISSION_DENIED
            ? 'Permissão de localização negada. Libere no cadeado ao lado do endereço do site e tente de novo.'
            : 'Não foi possível obter sua localização. Confira se o GPS está ligado.',
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }

  alternar(t: TipoPoi) {
    const s = new Set(this.filtro());
    s.has(t) ? s.delete(t) : s.add(t);
    this.filtro.set(s);
    this.desenharPois();
  }

  private desenharPois() {
    if (!this.mapa) return;
    limpar(this.camadaPois);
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
    this.carregando.set(true);
    this.msg.set('');
    this.rota.set(null);
    try {
      const eu = this.minhaPosicao();
      const [a, b] = await Promise.all([
        eu ? Promise.resolve({ lat: eu.lat, lon: eu.lng, nome: 'Minha localização' }) : buscarEndereco(this.origem),
        buscarEndereco(this.destino),
      ]);
      if (!a || !b) {
        this.msg.set(`Não encontramos ${!a ? 'a partida' : 'o destino'} em Florianópolis.`);
        return;
      }
      const pa = { lat: a.lat, lng: a.lon }, pb = { lat: b.lat, lng: b.lon };
      let linha: Coord[];
      try {
        const r = await fetch(`${ROTEADOR}/${a.lon},${a.lat};${b.lon},${b.lat}?overview=full&geometries=geojson`);
        const dados = await r.json();
        const rota = dados.routes[0];
        linha = rota.geometry.coordinates.map(([lng, lat]: number[]) => ({ lat, lng }));
        this.rota.set({ distancia: rota.distance, duracao: rota.duration, linhaReta: false });
      } catch {
        linha = [pa, pb];
        const d = distanciaMetros(pa, pb);
        this.rota.set({ distancia: d, duracao: d / (15 / 3.6), linhaReta: true }); // 15 km/h
      }
      if (this.mapa) {
        limpar(this.camadaRota);
        this.camadaRota.push(
          this.mapa.linha(linha),
          this.mapa.marcador(pa, '○', '#2f6847', { popup: a.nome }),
          this.mapa.marcador(pb, '⌖', '#d17b43', { popup: b.nome }),
        );
        this.mapa.enquadrar(linha);
      }
      this.carregarPois();
    } catch {
      this.msg.set('Falha ao buscar endereços. Verifique a internet.');
    } finally {
      this.carregando.set(false);
    }
  }
}
