import { Component, computed, input, output, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Metricas, StatusAlerta } from '../core/models';

/** Rótulo, ícone e cor de cada status de alerta (cor nunca aparece sozinha: sempre com ícone + texto). */
const STATUS: { chave: StatusAlerta; nome: string; icone: string; cor: string; tinta?: string }[] = [
  { chave: 'ABERTO', nome: 'Abertos', icone: '!', cor: 'var(--red, #c8412f)' },
  { chave: 'EM_ANALISE', nome: 'Em análise', icone: '…', cor: 'var(--sun, #f5b83d)', tinta: '#14233a' },
  { chave: 'RESOLVIDO', nome: 'Resolvidos', icone: '✓', cor: 'var(--green, #2f9a4a)' },
];

/**
 * Painel de métricas do admin: 4 números no topo, km por semana, alertas por
 * status e recompensas mais resgatadas. Gráficos em HTML/CSS puro (sem
 * biblioteca), com as cores do tema, então seguem o modo escuro sozinhos.
 */
@Component({
  selector: 'app-painel-metricas',
  imports: [DecimalPipe],
  template: `
    @let m = dados();
    <div class="kpis">
      <div class="kpi">
        <span class="kpi-icone azul" aria-hidden="true">🚲</span>
        <span class="kpi-rotulo">Ciclistas cadastrados</span>
        <strong>{{ m.ciclistas | number: '1.0-0' }}</strong>
      </div>
      <div class="kpi">
        <span class="kpi-icone verde" aria-hidden="true">🛣️</span>
        <span class="kpi-rotulo">Km pedalados</span>
        <strong>{{ m.kmTotal | number: '1.0-1' }} <small>km</small></strong>
        <span class="kpi-sub">em {{ m.trajetosAprovados | number: '1.0-0' }} trajetos aprovados</span>
      </div>
      <div class="kpi">
        <span class="kpi-icone verde" aria-hidden="true">🌱</span>
        <span class="kpi-rotulo">CO₂ evitado</span>
        <strong>{{ co2().valor | number: '1.0-1' }} <small>{{ co2().unidade }}</small></strong>
        <span class="kpi-sub">se esses km fossem de carro</span>
      </div>
      <div class="kpi">
        <span class="kpi-icone coral" aria-hidden="true">🎟️</span>
        <span class="kpi-rotulo">Cupons resgatados</span>
        <strong>{{ m.cuponsResgatados | number: '1.0-0' }}</strong>
        <span class="kpi-sub">{{ m.cuponsUtilizados | number: '1.0-0' }} já usados no parceiro</span>
      </div>
    </div>

    <div class="grade">
      <!-- KM POR SEMANA -->
      <article class="cartao largo">
        <header>
          <div>
            <h3>Km pedalados por semana</h3>
            <p class="muted">Trajetos aprovados, de segunda a domingo. Total no período: <b>{{ kmPeriodo() | number: '1.0-1' }} km</b></p>
          </div>
          <div class="chips" style="margin: 0; align-self: flex-start" role="group" aria-label="Período do gráfico">
            @for (n of opcoesSemanas; track n) {
              <button type="button" [class.ativo]="semanas() === n" (click)="trocarSemanas.emit(n)">{{ n }} semanas</button>
            }
          </div>
        </header>
        <div class="colunas" role="img" [attr.aria-label]="resumoSemanas()">
          <div class="eixo" aria-hidden="true">
            @for (t of escala().ticks; track t) {
              <span class="tick" [style.bottom.%]="(t / escala().max) * 100"><i>{{ t | number: '1.0-1' }}</i></span>
            }
          </div>
          @for (s of m.kmPorSemana; track s.inicio; let i = $index, ultimo = $last) {
            <div class="coluna" tabindex="0" (mouseenter)="foco.set(i)" (mouseleave)="foco.set(null)"
                 (focus)="foco.set(i)" (blur)="foco.set(null)" [class.apagada]="foco() !== null && foco() !== i">
              <div class="trilho">
                @if (foco() === i) {
                  <div class="dica" [style.bottom.%]="(s.km / escala().max) * 100">
                    <b>{{ s.km | number: '1.0-1' }} km</b>
                    <span>{{ s.trajetos }} {{ s.trajetos === 1 ? 'trajeto' : 'trajetos' }}</span>
                    <span>semana de {{ diaMes(s.inicio) }}</span>
                  </div>
                } @else if ((ultimo || i === indiceMax()) && s.km > 0) {
                  <span class="valor" [style.bottom.%]="(s.km / escala().max) * 100">{{ s.km | number: '1.0-0' }}</span>
                }
                <div class="barra" [style.height.%]="(s.km / escala().max) * 100" [class.vazia]="s.km === 0"></div>
              </div>
              <span class="rotulo">{{ ultimo ? 'Atual' : diaMes(s.inicio) }}</span>
            </div>
          }
        </div>
        <details class="como-tabela">
          <summary>Ver como tabela</summary>
          <table class="tabela">
            <thead><tr><th>Semana de</th><th>Km</th><th>Trajetos</th></tr></thead>
            <tbody>
              @for (s of m.kmPorSemana; track s.inicio) {
                <tr><td>{{ diaMes(s.inicio) }}</td><td>{{ s.km | number: '1.0-1' }}</td><td>{{ s.trajetos }}</td></tr>
              }
            </tbody>
          </table>
        </details>
      </article>

      <!-- ALERTAS POR STATUS -->
      <article class="cartao">
        <header>
          <div>
            <h3>Alertas por status</h3>
            <p class="muted">{{ totalAlertas() | number: '1.0-0' }} alertas de infraestrutura enviados</p>
          </div>
        </header>
        @if (totalAlertas() > 0) {
          <div class="empilhada" role="img" [attr.aria-label]="resumoAlertas()">
            @for (s of alertas(); track s.chave) {
              @if (s.qtd > 0) {
                <span [style.flex-grow]="s.qtd" [style.background]="s.cor" [title]="s.nome + ': ' + s.qtd"></span>
              }
            }
          </div>
        }
        <ul class="status">
          @for (s of alertas(); track s.chave) {
            <li>
              <span class="status-icone" [style.background]="s.cor" [style.color]="s.tinta" aria-hidden="true">{{ s.icone }}</span>
              <span>{{ s.nome }}</span>
              <b>{{ s.qtd | number: '1.0-0' }}</b>
              <small class="muted">{{ s.pct | number: '1.0-0' }}%</small>
            </li>
          }
        </ul>
        <button type="button" class="link" (click)="verAlertas.emit()">Moderar alertas →</button>
      </article>

      <!-- RECOMPENSAS MAIS RESGATADAS -->
      <article class="cartao">
        <header>
          <div>
            <h3>Recompensas mais resgatadas</h3>
            <p class="muted">Cupons emitidos por recompensa</p>
          </div>
        </header>
        @if (m.recompensasMaisResgatadas.length) {
          <ol class="ranking">
            @for (r of m.recompensasMaisResgatadas; track r.recompensaId) {
              <li [title]="r.titulo + ': ' + r.resgates + ' resgates'">
                <span class="ranking-nome">{{ r.titulo }}</span>
                <span class="ranking-barra"><span [style.width.%]="(r.resgates / maxResgates()) * 100"></span></span>
                <b>{{ r.resgates | number: '1.0-0' }}</b>
              </li>
            }
          </ol>
        } @else {
          <p class="muted">Nenhum cupom resgatado ainda.</p>
        }
      </article>
    </div>
  `,
  styles: `
    :host { display: block; }
    h3 { font-size: 16px; margin: 0 0 2px; }
    header p { margin: 0; font-size: 13px; }

    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 18px; }
    .kpi { background: var(--card, #fff); border: 1px solid var(--line); border-radius: var(--radius); padding: 16px 18px;
      display: grid; grid-template-columns: 44px 1fr; column-gap: 12px; align-items: center; }
    .kpi-icone { grid-row: span 3; width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; font-size: 20px; }
    .kpi-icone.azul { background: var(--blue-soft); }
    .kpi-icone.verde { background: var(--green-soft); }
    .kpi-icone.coral { background: var(--coral-soft); }
    .kpi-rotulo { font-size: 12px; font-weight: 700; color: var(--muted); letter-spacing: 0.3px; }
    .kpi strong { font: 800 28px Manrope, sans-serif; letter-spacing: -1px; color: var(--ink); line-height: 1.15; }
    .kpi strong small { font-size: 14px; font-weight: 700; color: var(--muted); letter-spacing: 0; }
    .kpi-sub { font-size: 12px; color: var(--muted); }

    .grade { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .cartao { background: var(--card, #fff); border: 1px solid var(--line); border-radius: var(--radius); padding: 18px; min-width: 0; }
    .cartao.largo { grid-column: 1 / -1; }
    .cartao header { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }

    .colunas { position: relative; display: flex; gap: 6px; height: 230px; padding: 22px 0 0 34px; }
    .eixo { position: absolute; left: 34px; right: 0; top: 22px; bottom: 26px; pointer-events: none; }
    .tick { position: absolute; left: 0; right: 0; border-top: 1px solid var(--line); }
    .tick i { position: absolute; right: calc(100% + 6px); top: -8px; font-style: normal; font-size: 11px; color: var(--muted); }
    .coluna { flex: 1; display: flex; flex-direction: column; align-items: center; min-width: 0; outline: none; cursor: default; transition: opacity 0.15s; }
    .coluna.apagada { opacity: 0.45; }
    .coluna:focus-visible .barra { box-shadow: 0 0 0 2px var(--card, #fff), 0 0 0 4px var(--blue); }
    .trilho { position: relative; flex: 1; width: 100%; display: flex; align-items: flex-end; justify-content: center; }
    .barra { width: 100%; max-width: 40px; background: var(--blue); border-radius: 4px 4px 0 0; position: relative; z-index: 1; }
    .barra.vazia { height: 2px !important; background: var(--line); }
    .valor { position: absolute; margin-bottom: 4px; font-size: 12px; font-weight: 700; color: var(--ink); }
    .dica { position: absolute; z-index: 3; margin-bottom: 8px; background: var(--ink); color: var(--paper); border-radius: 8px;
      padding: 7px 10px; font-size: 12px; white-space: nowrap; display: grid; gap: 1px; text-align: center; box-shadow: var(--shadow-sm); }
    .rotulo { height: 26px; padding-top: 6px; font-size: 11px; color: var(--muted); white-space: nowrap; }
    .como-tabela { margin-top: 10px; font-size: 13px; }
    .como-tabela summary { cursor: pointer; color: var(--muted); }
    .como-tabela .tabela { margin-top: 8px; max-width: 360px; }

    .empilhada { display: flex; gap: 2px; height: 14px; border-radius: 4px; overflow: hidden; margin-bottom: 14px; }
    .status { list-style: none; padding: 0; margin: 0 0 14px; display: grid; gap: 8px; }
    .status li { display: grid; grid-template-columns: 24px 1fr auto 44px; align-items: center; gap: 10px; font-size: 14px; }
    .status-icone { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; color: #fff; font-size: 12px; font-weight: 800; }
    .status b { font: 700 16px Manrope, sans-serif; color: var(--ink); }
    .status small { text-align: right; }

    .ranking { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
    .ranking li { display: grid; grid-template-columns: minmax(0, 1fr) 32px; gap: 4px 10px; align-items: center; font-size: 14px; }
    .ranking-nome { grid-column: 1 / -1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink); }
    .ranking-barra { height: 10px; background: var(--soft); border-radius: 0 4px 4px 0; }
    .ranking-barra span { display: block; height: 100%; min-width: 4px; background: var(--blue); border-radius: 0 4px 4px 0; }
    .ranking b { text-align: right; font: 700 15px Manrope, sans-serif; color: var(--ink); }

    @media (max-width: 900px) {
      .kpis { grid-template-columns: repeat(2, 1fr); }
      .grade { grid-template-columns: 1fr; }
    }
    @media (max-width: 520px) {
      .kpis { gap: 10px; }
      .kpi { grid-template-columns: 1fr; padding: 12px 14px; }
      .kpi-icone { display: none; }
      .kpi strong { font-size: 24px; }
      .colunas { gap: 3px; }
      .rotulo { font-size: 10px; }
    }
  `,
})
export class PainelMetricas {
  readonly dados = input.required<Metricas>();
  readonly semanas = input(8);
  readonly trocarSemanas = output<number>();
  readonly verAlertas = output<void>();

  protected readonly opcoesSemanas = [4, 8, 12];
  protected readonly foco = signal<number | null>(null);

  /** Acima de 1 tonelada, mostra em t. */
  protected readonly co2 = computed(() => {
    const kg = this.dados().co2EvitadoKg;
    return kg >= 1000 ? { valor: kg / 1000, unidade: 't' } : { valor: kg, unidade: 'kg' };
  });

  protected readonly kmPeriodo = computed(() => this.dados().kmPorSemana.reduce((s, x) => s + x.km, 0));

  /** Topo "redondo" do eixo e 3 linhas de grade. */
  protected readonly escala = computed(() => escalaRedonda(Math.max(0, ...this.dados().kmPorSemana.map((s) => s.km))));

  protected readonly indiceMax = computed(() => {
    const kms = this.dados().kmPorSemana.map((s) => s.km);
    return kms.indexOf(Math.max(...kms));
  });

  protected readonly alertas = computed(() => {
    const porStatus = this.dados().alertasPorStatus;
    const total = STATUS.reduce((s, x) => s + (porStatus[x.chave] ?? 0), 0);
    return STATUS.map((s) => {
      const qtd = porStatus[s.chave] ?? 0;
      return { ...s, qtd, pct: total ? (qtd / total) * 100 : 0 };
    });
  });

  protected readonly totalAlertas = computed(() => this.alertas().reduce((s, x) => s + x.qtd, 0));
  protected readonly maxResgates = computed(() => Math.max(1, ...this.dados().recompensasMaisResgatadas.map((r) => r.resgates)));

  protected readonly resumoSemanas = computed(() =>
    'Km por semana: ' + this.dados().kmPorSemana.map((s) => `${this.diaMes(s.inicio)}: ${s.km.toLocaleString('pt-BR')} km`).join('; '));
  protected readonly resumoAlertas = computed(() => this.alertas().map((s) => `${s.nome}: ${s.qtd}`).join(', '));

  /** "2026-12-07" → "07/12" */
  protected diaMes(iso: string) {
    const [, mes, dia] = iso.split('-');
    return `${dia}/${mes}`;
  }
}

/** Escolhe um topo de eixo "redondo" logo acima do máximo e devolve as marcas 0, metade e topo. */
export function escalaRedonda(maximo: number): { max: number; ticks: number[] } {
  if (maximo <= 0) return { max: 10, ticks: [0, 5, 10] };
  const potencia = 10 ** Math.floor(Math.log10(maximo));
  const passo = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((f) => f * potencia).find((v) => v >= maximo)!;
  return { max: passo, ticks: [0, passo / 2, passo] };
}
