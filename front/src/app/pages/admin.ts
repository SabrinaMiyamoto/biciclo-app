import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, inject, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, mensagemErro } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Alerta, ConquistaAdmin, ConquistaRequest, FiltroPoisAdmin, Metricas, NOMES_POI, NOMES_ROLE, Poi, PoiRequest, Recompensa, Role, StatusAlerta, TipoPoi, Usuario } from '../core/models';
import { EMOJI_POI, MapaBiciclo } from '../shared/mapa';
import { PainelMetricas } from '../shared/painel-metricas';

type Aba = 'painel' | 'alertas' | 'pois' | 'recompensas' | 'conquistas' | 'usuarios';

@Component({
  selector: 'app-admin',
  imports: [DatePipe, FormsModule, RouterLink, PainelMetricas],
  template: `
    <section class="section">
      <div class="section-heading">
        <div><span class="eyebrow">ADMINISTRAÇÃO</span><h2>Painel do <em>Biciclo.</em></h2></div>
      </div>
      <div class="abas">
        <button [class.ativo]="aba() === 'painel'" (click)="trocar('painel')">Visão geral</button>
        <button [class.ativo]="aba() === 'alertas'" (click)="trocar('alertas')">Alertas</button>
        <button [class.ativo]="aba() === 'pois'" (click)="trocar('pois')">Pontos de apoio</button>
        <button [class.ativo]="aba() === 'recompensas'" (click)="trocar('recompensas')">Recompensas</button>
        <button [class.ativo]="aba() === 'conquistas'" (click)="trocar('conquistas')">Conquistas</button>
        <button [class.ativo]="aba() === 'usuarios'" (click)="trocar('usuarios')">Usuários</button>
      </div>
      @if (msg()) { <p class="aviso">{{ msg() }}</p> }

      <!-- VISÃO GERAL -->
      <div [hidden]="aba() !== 'painel'">
        @if (metricas(); as m) {
          <app-painel-metricas [dados]="m" [semanas]="semanas()" (trocarSemanas)="carregarMetricas($event)" (verAlertas)="trocar('alertas')" />
        } @else if (!msg()) {
          <p class="muted">Carregando métricas...</p>
        }
      </div>

      <!-- ALERTAS -->
      <div [hidden]="aba() !== 'alertas'">
        <div class="chips">
          <button [class.ativo]="!filtroAlerta()" (click)="filtrarAlertas(undefined)">Todos</button>
          @for (s of statusAlerta; track s) {
            <button [class.ativo]="filtroAlerta() === s" (click)="filtrarAlertas(s)">{{ s }}</button>
          }
        </div>
        <table class="tabela">
          <thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th>Local</th><th>Situação</th></tr></thead>
          <tbody>
            @for (a of alertas(); track a.id) {
              <tr>
                <td>{{ a.createdAt | date: 'dd/MM/yy HH:mm' }}</td>
                <td>{{ a.tipo }}</td>
                <td>{{ a.descricao }} @if (a.fotoUrl) { <a [href]="a.fotoUrl" target="_blank" rel="noopener">foto</a> }</td>
                <td><a [href]="linkGoogleMaps(a.latitude, a.longitude)" target="_blank" rel="noopener">ver no mapa</a></td>
                <td>
                  <select [ngModel]="a.status" (ngModelChange)="mudarStatus(a, $event)">
                    @for (s of statusAlerta; track s) { <option [value]="s">{{ s }}</option> }
                  </select>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="muted">Nenhum alerta.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- POIS -->
      <div [hidden]="aba() !== 'pois'">
        <div class="route-layout">
          <form class="route-panel" (ngSubmit)="salvarPoi()">
            <h3>{{ poiEditando() ? 'Editar ponto' : 'Novo ponto' }}</h3>
            <label for="ptipo">Tipo</label>
            <select id="ptipo" name="ptipo" [(ngModel)]="poi.tipo">
              @for (t of tiposPoi; track t) { <option [value]="t">{{ nomesPoi[t] }}</option> }
            </select>
            <label for="pdesc">Descrição</label>
            <input id="pdesc" name="pdesc" [(ngModel)]="poi.descricao" required maxlength="200" />
            <label for="pcap">Capacidade (bicicletários)</label>
            <input id="pcap" name="pcap" type="number" min="0" [(ngModel)]="poi.capacidade" />
            <p class="form-note">Local: {{ poi.latitude.toFixed(5) }}, {{ poi.longitude.toFixed(5) }} (clique no mapa para mudar)</p>
            <button class="button button-primary full">{{ poiEditando() ? 'Salvar' : 'Cadastrar' }} <span>→</span></button>
            @if (poiEditando()) {
              @if (poi.ativo === false) {
                <button type="button" class="button button-ghost full" (click)="reativarPoi(poiEditando()!)">Reativar ponto</button>
              } @else {
                <button type="button" class="button button-ghost full" (click)="desativarPoi()">Desativar ponto</button>
              }
              <button type="button" class="button button-ghost full" (click)="novoPoi()">Cancelar</button>
            }
            <hr />
            <button type="button" class="button button-ghost full" (click)="importarOsm()" [disabled]="importando()">
              {{ importando() ? 'Importando...' : 'Importar do OpenStreetMap' }}
            </button>
            <p class="form-note">Busca bicicletários, oficinas, pontos de apoio e terminais na região de Florianópolis.</p>
          </form>
          <div class="map-wrap"><div #mapa class="mapa"></div></div>
        </div>

        <h3 class="subtitulo">Todos os pontos ({{ pois().length }})</h3>
        <form class="filtros" (ngSubmit)="carregarPois()">
          <select name="fativo" [(ngModel)]="filtroAtivo" (ngModelChange)="carregarPois()" aria-label="Situação">
            <option value="">Ativos e desativados</option>
            <option value="true">Só ativos</option>
            <option value="false">Só desativados</option>
          </select>
          <select name="ftipo" [(ngModel)]="filtroPoi.tipo" (ngModelChange)="carregarPois()" aria-label="Tipo">
            <option [ngValue]="undefined">Todos os tipos</option>
            @for (t of tiposPoi; track t) { <option [ngValue]="t">{{ nomesPoi[t] }}</option> }
          </select>
          <select name="forigem" [(ngModel)]="filtroPoi.origem" (ngModelChange)="carregarPois()" aria-label="Origem">
            <option [ngValue]="undefined">Qualquer origem</option>
            <option value="MANUAL">Cadastro manual</option>
            <option value="OSM">OpenStreetMap</option>
          </select>
          <input name="fbusca" [(ngModel)]="filtroPoi.busca" placeholder="Buscar na descrição" />
          <button class="button button-ghost">Filtrar</button>
        </form>
        <table class="tabela">
          <thead><tr><th>Tipo</th><th>Descrição</th><th>Origem</th><th>Situação</th><th></th></tr></thead>
          <tbody>
            @for (p of pois(); track p.id) {
              <tr [class.inativo]="p.ativo === false">
                <td>{{ nomesPoi[p.tipo] }}</td>
                <td>{{ p.descricao }} @if (p.capacidade) { <small class="muted">({{ p.capacidade }} vagas)</small> }</td>
                <td>{{ p.origem === 'OSM' ? 'OpenStreetMap' : 'Manual' }}</td>
                <td>{{ p.ativo === false ? 'Desativado' : 'Ativo' }}</td>
                <td class="acoes">
                  <button type="button" class="link" (click)="editarPoi(p, true)">Editar</button>
                  @if (p.ativo === false) {
                    <button type="button" class="link" (click)="reativarPoi(p.id)">Reativar</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="muted">Nenhum ponto com esses filtros.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- RECOMPENSAS -->
      <div [hidden]="aba() !== 'recompensas'">
        <div class="chips">
          <button [class.ativo]="filtroRecompensa() === undefined" (click)="filtrarRecompensas(undefined)">Todas</button>
          <button [class.ativo]="filtroRecompensa() === true" (click)="filtrarRecompensas(true)">Ativas</button>
          <button [class.ativo]="filtroRecompensa() === false" (click)="filtrarRecompensas(false)">Inativas</button>
        </div>
        <h3 class="subtitulo">Recompensas ({{ recompensas().length }})</h3>
        <table class="tabela">
          <thead><tr><th>Título</th><th>Parceiro</th><th>Pontos</th><th>Estoque</th><th>Validade</th><th>Situação</th><th></th></tr></thead>
          <tbody>
            @for (r of recompensas(); track r.id) {
              <tr [class.inativo]="!r.ativa">
                <td><a [routerLink]="['/recompensas', r.id]">{{ r.titulo }}</a></td>
                <td>{{ nomeParceiro(r.parceiroId) }}</td>
                <td>{{ r.custoPontos }}</td>
                <td>{{ r.quantidadeEstoque }}</td>
                <td>{{ r.dataExpiracao ? (r.dataExpiracao | date: 'dd/MM/yyyy') : '—' }}</td>
                <td><span class="selo" [attr.data-status]="r.ativa ? 'APROVADO' : 'REJEITADO'">{{ r.ativa ? 'Ativa' : 'Inativa' }}</span></td>
                <td class="acoes">
                  <a class="link" [routerLink]="['/recompensas', r.id]">Ver</a>
                  <a class="link" routerLink="/parceiro" [queryParams]="{ editar: r.id }">Editar</a>
                  @if (r.ativa) {
                    <button type="button" class="link" (click)="desativarRecompensa(r)">Desativar</button>
                  } @else {
                    <button type="button" class="link" (click)="reativarRecompensa(r)">Reativar</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="muted">Nenhuma recompensa com esse filtro.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- CONQUISTAS -->
      <div [hidden]="aba() !== 'conquistas'">
        <form class="route-panel" (ngSubmit)="salvarConquista()">
          <h3>{{ conquistaEditando() ? 'Editar conquista' : 'Nova conquista' }}</h3>
          <label for="ctitulo">Título</label>
          <input id="ctitulo" name="ctitulo" [(ngModel)]="conquista.titulo" required maxlength="120" />
          <label for="cdesc">Descrição</label>
          <input id="cdesc" name="cdesc" [(ngModel)]="conquista.descricao" maxlength="500" />
          <label for="cpontos">Pontos ganhos</label>
          <input id="cpontos" name="cpontos" type="number" min="1" [(ngModel)]="conquista.pontos" required />
          <label for="ccrit">Quem pode reivindicar</label>
          <select id="ccrit" name="ccrit" [(ngModel)]="conquista.criterio">
            <option value="DISTANCIA_TOTAL">Quem pedalar uma distância total</option>
            <option value="USUARIO">Só os e-mails indicados</option>
          </select>
          @if (conquista.criterio === 'DISTANCIA_TOTAL') {
            <label for="ckm">Meta (km somados em trajetos aprovados)</label>
            <input id="ckm" name="ckm" type="number" min="0.1" step="0.1" [(ngModel)]="conquista.metaKm" required />
          } @else {
            <label for="cemails">E-mails (separados por vírgula)</label>
            <input id="cemails" name="cemails" [(ngModel)]="emailsTexto" required placeholder="ciclista@exemplo.com" />
          }
          <button class="button button-primary full">{{ conquistaEditando() ? 'Salvar' : 'Cadastrar' }} <span>→</span></button>
          @if (conquistaEditando()) {
            <button type="button" class="button button-ghost full" (click)="novaConquista()">Cancelar</button>
          }
        </form>
        <h3 class="subtitulo">Conquistas ({{ conquistas().length }})</h3>
        <table class="tabela">
          <thead><tr><th>Título</th><th>Pontos</th><th>Regra</th><th>Situação</th><th></th></tr></thead>
          <tbody>
            @for (c of conquistas(); track c.id) {
              <tr [class.inativo]="!c.ativa">
                <td>{{ c.titulo }}</td>
                <td>+{{ c.pontos }}</td>
                <td>{{ c.criterio === 'DISTANCIA_TOTAL' ? c.metaKm + ' km pedalados' : c.emails.join(', ') }}</td>
                <td><span class="selo" [attr.data-status]="c.ativa ? 'APROVADO' : 'REJEITADO'">{{ c.ativa ? 'Ativa' : 'Inativa' }}</span></td>
                <td class="acoes">
                  <button type="button" class="link" (click)="editarConquista(c)">Editar</button>
                  @if (c.ativa) {
                    <button type="button" class="link" (click)="desativarConquista(c)">Desativar</button>
                  } @else {
                    <button type="button" class="link" (click)="reativarConquista(c)">Reativar</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="muted">Nenhuma conquista cadastrada.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <!-- USUÁRIOS -->
      <div [hidden]="aba() !== 'usuarios'">
        <table class="tabela">
          <thead><tr><th>Nome</th><th>E-mail</th><th>Pontos</th><th>Perfil</th></tr></thead>
          <tbody>
            @for (u of usuarios(); track u.id) {
              <tr>
                <td>{{ u.nome }}</td>
                <td>{{ u.email }}</td>
                <td>{{ u.saldoPontos ?? 0 }}</td>
                <td>
                  <select [ngModel]="u.role" (ngModelChange)="mudarRole(u, $event)" [disabled]="u.id === auth.sessao()?.id">
                    @for (r of roles; track r) { <option [value]="r">{{ nomesRole[r] }}</option> }
                  </select>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class Admin implements OnInit, AfterViewInit, OnDestroy {
  private api = inject(ApiService);
  protected auth = inject(AuthService);
  private el = viewChild.required<ElementRef<HTMLElement>>('mapa');
  private mapa: MapaBiciclo | null = null;
  private camada: google.maps.marker.AdvancedMarkerElement[] = [];
  private marcadorNovo: google.maps.marker.AdvancedMarkerElement | null = null;
  private mapaPronto?: Promise<void>;

  protected aba = signal<Aba>('painel');
  protected metricas = signal<Metricas | null>(null);
  protected semanas = signal(8);
  protected msg = signal('');
  protected statusAlerta: StatusAlerta[] = ['ABERTO', 'EM_ANALISE', 'RESOLVIDO'];
  protected filtroAlerta = signal<StatusAlerta | undefined>(undefined);
  protected alertas = signal<Alerta[]>([]);
  protected tiposPoi = Object.keys(NOMES_POI) as TipoPoi[];
  protected nomesPoi = NOMES_POI;
  protected poi: PoiRequest = this.poiVazio();
  protected poiEditando = signal<string | null>(null);
  protected importando = signal(false);
  /** Lista do admin: inclui desativados e não tem limite de raio (GET /admin/pois). */
  protected pois = signal<Poi[]>([]);
  protected filtroPoi: FiltroPoisAdmin = {};
  protected filtroAtivo: '' | 'true' | 'false' = '';
  protected roles = Object.keys(NOMES_ROLE) as Role[];
  protected nomesRole = NOMES_ROLE;
  protected usuarios = signal<Usuario[]>([]);
  protected recompensas = signal<Recompensa[]>([]);
  protected filtroRecompensa = signal<boolean | undefined>(undefined);
  protected conquistas = signal<ConquistaAdmin[]>([]);
  protected conquistaEditando = signal<string | null>(null);
  protected conquista: ConquistaRequest = this.conquistaVazia();
  protected emailsTexto = '';

  ngOnInit() {
    this.carregarMetricas(this.semanas());
  }

  ngAfterViewInit() {
    this.mapaPronto = MapaBiciclo.criar(this.el().nativeElement).then((m) => {
      this.mapa = m;
      m?.aoClicar((p) => {
        this.poi.latitude = p.lat;
        this.poi.longitude = p.lng;
        this.marcadorNovo = m.mover(this.marcadorNovo, p, '＋', '#f0773a');
      });
    });
  }

  ngOnDestroy() {
    this.mapa?.destruir();
    this.mapa = null;
  }

  trocar(a: Aba) {
    this.aba.set(a);
    this.msg.set('');
    if (a === 'painel') this.carregarMetricas(this.semanas());
    if (a === 'alertas') this.carregarAlertas();
    if (a === 'pois') {
      this.carregarPois();
    }
    if (a === 'recompensas') this.carregarRecompensas();
    if (a === 'conquistas') this.carregarConquistas();
    if (a === 'usuarios') this.tentar(async () => this.usuarios.set(await firstValueFrom(this.api.adminUsuarios())));
  }

  carregarMetricas(semanas: number) {
    this.semanas.set(semanas);
    this.tentar(async () => this.metricas.set(await firstValueFrom(this.api.adminMetricas(semanas))));
  }

  linkGoogleMaps(lat: number, lon: number) {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
  }

  filtrarAlertas(s?: StatusAlerta) {
    this.filtroAlerta.set(s);
    this.carregarAlertas();
  }

  mudarStatus(a: Alerta, status: StatusAlerta) {
    this.tentar(async () => {
      await firstValueFrom(this.api.adminStatusAlerta(a.id, status));
      await this.carregarAlertas();
    });
  }

  mudarRole(u: Usuario, role: Role) {
    if (!confirm(`Mudar ${u.nome || u.email} para ${NOMES_ROLE[role]}?`)) {
      this.usuarios.update((l) => [...l]); // devolve o select ao valor anterior
      return;
    }
    this.tentar(async () => {
      const atualizado = await firstValueFrom(this.api.adminAlterarRole(u.id, role));
      this.usuarios.update((l) => l.map((x) => (x.id === u.id ? atualizado : x)));
    });
  }

  /** Nome do parceiro pela lista de usuários; cai no UID se ainda não carregou. */
  nomeParceiro(id: string) {
    const u = this.usuarios().find((x) => x.id === id);
    return u ? u.nome || u.email : id;
  }

  filtrarRecompensas(ativa?: boolean) {
    this.filtroRecompensa.set(ativa);
    this.carregarRecompensas();
  }

  desativarRecompensa(r: Recompensa) {
    if (!confirm(`Desativar "${r.titulo}"? Ela sai do catálogo, mas os cupons já emitidos continuam valendo.`)) return;
    this.tentar(async () => {
      await firstValueFrom(this.api.desativarRecompensa(r.id));
      this.msg.set('Recompensa desativada.');
      await this.carregarRecompensas();
    });
  }

  reativarRecompensa(r: Recompensa) {
    this.tentar(async () => {
      await firstValueFrom(this.api.editarRecompensa(r.id, {
        titulo: r.titulo, descricao: r.descricao, custoPontos: r.custoPontos,
        quantidadeEstoque: r.quantidadeEstoque, dataExpiracao: r.dataExpiracao ?? null, ativa: true,
      }));
      this.msg.set('Recompensa reativada: ela volta ao catálogo.');
      await this.carregarRecompensas();
    });
  }

  private async carregarRecompensas() {
    await this.tentar(async () => {
      const [lista, usuarios] = await Promise.all([
        firstValueFrom(this.api.adminRecompensas(this.filtroRecompensa())),
        this.usuarios().length ? Promise.resolve(this.usuarios()) : firstValueFrom(this.api.adminUsuarios()),
      ]);
      this.recompensas.set(lista);
      this.usuarios.set(usuarios);
    });
  }

  novoPoi() {
    this.poiEditando.set(null);
    this.poi = this.poiVazio();
    if (this.marcadorNovo) this.marcadorNovo.map = null;
  }

  salvarPoi() {
    const id = this.poiEditando();
    this.tentar(async () => {
      await firstValueFrom(id ? this.api.adminEditarPoi(id, this.poi) : this.api.adminCriarPoi(this.poi));
      this.msg.set(id ? 'Ponto atualizado.' : 'Ponto cadastrado.');
      this.novoPoi();
      await this.carregarPois();
    });
  }

  desativarPoi() {
    const id = this.poiEditando();
    if (!id || !confirm('Desativar este ponto? Ele some da busca pública.')) return;
    this.tentar(async () => {
      await firstValueFrom(this.api.adminDesativarPoi(id));
      this.novoPoi();
      await this.carregarPois();
    });
  }

  reativarPoi(id: string) {
    this.tentar(async () => {
      await firstValueFrom(this.api.adminReativarPoi(id));
      this.msg.set('Ponto reativado: ele volta a aparecer no mapa público.');
      if (this.poiEditando() === id) this.poi.ativo = true;
      await this.carregarPois();
    });
  }

  importarOsm() {
    this.importando.set(true);
    this.tentar(async () => {
      const r = await firstValueFrom(this.api.adminImportarOsm());
      this.msg.set(`OpenStreetMap: ${r.recebidos} recebidos, ${r.criados} novos, ${r.atualizados} atualizados, ${r.ignorados} ignorados.`);
      await this.carregarPois();
    }).finally(() => this.importando.set(false));
  }

  editarPoi(p: Poi, centralizar = false) {
    this.poiEditando.set(p.id);
    // Mantém a situação atual: salvar um ponto desativado não o reativa sem querer.
    this.poi = { tipo: p.tipo, descricao: p.descricao, latitude: p.latitude, longitude: p.longitude, capacidade: p.capacidade ?? null, ativo: p.ativo ?? true };
    const pos = { lat: p.latitude, lng: p.longitude };
    if (this.mapa) {
      this.marcadorNovo = this.mapa.mover(this.marcadorNovo, pos, '＋', '#f0773a');
      if (centralizar) this.mapa.centralizar(pos, 17);
    }
    if (centralizar) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async carregarPois() {
    await this.tentar(async () => {
      const filtro: FiltroPoisAdmin = {
        ...this.filtroPoi,
        busca: this.filtroPoi.busca?.trim() || undefined,
        ativo: this.filtroAtivo === '' ? undefined : this.filtroAtivo === 'true',
      };
      this.pois.set(await firstValueFrom(this.api.adminPois(filtro)));
      await this.mapaPronto;
      this.desenharPois();
    });
  }

  /** Desativados aparecem em cinza no mapa. */
  private desenharPois() {
    const mapa = this.mapa;
    if (!mapa) return;
    mapa.limpar(this.camada);
    for (const p of this.pois()) {
      const pos = { lat: p.latitude, lng: p.longitude };
      const op = { titulo: p.descricao + (p.ativo === false ? ' (desativado)' : ''), aoClicar: () => this.editarPoi(p) };
      this.camada.push(p.ativo === false
        ? mapa.marcador(pos, EMOJI_POI[p.tipo] ?? '📍', '#c5cdd8', op)
        : mapa.marcadorPoi(pos, p.tipo, op));
    }
  }

  novaConquista() {
    this.conquistaEditando.set(null);
    this.conquista = this.conquistaVazia();
    this.emailsTexto = '';
  }

  editarConquista(c: ConquistaAdmin) {
    this.conquistaEditando.set(c.id);
    this.conquista = { titulo: c.titulo, descricao: c.descricao, pontos: c.pontos, criterio: c.criterio, metaKm: c.metaKm ?? null };
    this.emailsTexto = c.emails.join(', ');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  salvarConquista() {
    const id = this.conquistaEditando();
    const body: ConquistaRequest = {
      ...this.conquista,
      emails: this.conquista.criterio === 'USUARIO' ? this.emailsTexto.split(',').map((e) => e.trim()).filter(Boolean) : [],
    };
    this.tentar(async () => {
      await firstValueFrom(id ? this.api.adminEditarConquista(id, body) : this.api.adminCriarConquista(body));
      this.msg.set(id ? 'Conquista atualizada.' : 'Conquista cadastrada.');
      this.novaConquista();
      await this.carregarConquistas();
    });
  }

  desativarConquista(c: ConquistaAdmin) {
    if (!confirm(`Desativar "${c.titulo}"? Ela some para quem ainda não reivindicou.`)) return;
    this.tentar(async () => {
      await firstValueFrom(this.api.adminDesativarConquista(c.id));
      await this.carregarConquistas();
    });
  }

  reativarConquista(c: ConquistaAdmin) {
    this.tentar(async () => {
      await firstValueFrom(this.api.adminEditarConquista(c.id, {
        titulo: c.titulo, descricao: c.descricao, pontos: c.pontos, criterio: c.criterio,
        metaKm: c.metaKm ?? null, emails: c.emails, ativa: true,
      }));
      await this.carregarConquistas();
    });
  }

  private async carregarConquistas() {
    await this.tentar(async () => this.conquistas.set(await firstValueFrom(this.api.adminConquistas())));
  }

  private conquistaVazia(): ConquistaRequest {
    return { titulo: '', descricao: '', pontos: 50, criterio: 'DISTANCIA_TOTAL', metaKm: 10 };
  }

  private async carregarAlertas() {
    await this.tentar(async () => this.alertas.set(await firstValueFrom(this.api.adminAlertas(this.filtroAlerta()))));
  }

  private poiVazio(): PoiRequest {
    return { tipo: 'BICICLETARIO', descricao: '', latitude: -27.5954, longitude: -48.548, capacidade: null };
  }

  private async tentar(f: () => Promise<void>) {
    try {
      await f();
    } catch (e) {
      this.msg.set(mensagemErro(e));
    }
  }
}
