import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, mensagemErro } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Cupom, Recompensa } from '../core/models';

/** Detalhe de uma recompensa: /recompensas/:id (precisa estar logado, como a rota da API). */
@Component({
  selector: 'app-recompensa-detalhe',
  imports: [DatePipe, RouterLink],
  template: `
    <section class="section">
      <a class="link" routerLink="/recompensas">← Voltar às recompensas</a>

      @if (msg()) { <p class="aviso">{{ msg() }}</p> }

      @if (carregando()) {
        <p class="muted">Carregando…</p>
      } @else if (r(); as r) {
        <div class="section-heading">
          <div>
            <span class="eyebrow">RECOMPENSA</span>
            <h2>{{ r.titulo }}</h2>
          </div>
          <span class="selo" [attr.data-status]="r.ativa ? 'APROVADO' : 'REJEITADO'">{{ r.ativa ? 'Ativa' : 'Inativa' }}</span>
        </div>

        <article class="support-card">
          <span class="card-tag">{{ r.custoPontos }} PONTOS</span>
          @if (r.descricao) { <p>{{ r.descricao }}</p> } @else { <p class="muted">Sem descrição.</p> }

          <table class="tabela">
            <tbody>
              <tr><th>Custo</th><td>{{ r.custoPontos }} pontos</td></tr>
              <tr><th>Estoque</th><td>{{ r.quantidadeEstoque }} disponível(is)</td></tr>
              <tr><th>Validade</th><td>{{ r.dataExpiracao ? (r.dataExpiracao | date: 'dd/MM/yyyy') : 'Sem data de expiração' }}</td></tr>
              <tr><th>Situação</th><td>{{ r.ativa ? 'Ativa no catálogo' : 'Inativa (fora do catálogo)' }}</td></tr>
              @if (podeGerir()) {
                <tr><th>ID</th><td><code class="codigo">{{ r.id }}</code></td></tr>
                <tr><th>Parceiro (UID)</th><td><code class="codigo">{{ r.parceiroId }}</code></td></tr>
              }
            </tbody>
          </table>

          @if (auth.role() === 'CYCLIST') {
            <p>Seu saldo: <strong>{{ saldo() ?? 0 }} pontos</strong></p>
            <button class="button button-primary full" (click)="resgatar(r)"
                    [disabled]="!podeResgatar() || resgatando()">
              {{ motivoBloqueio() || 'Resgatar' }}
            </button>
          }

          @if (podeGerir()) {
            <a class="button button-ghost full" routerLink="/parceiro" [queryParams]="{ editar: r.id }">Editar recompensa</a>
          }
        </article>

        @if (auth.role() === 'CYCLIST') {
          <h3 class="subtitulo">Meus cupons desta recompensa</h3>
          <table class="tabela">
            <thead><tr><th>Código</th><th>Resgate</th><th>Situação</th></tr></thead>
            <tbody>
              @for (c of cupons(); track c.id) {
                <tr>
                  <td><code class="codigo">{{ c.codigoValidacao }}</code></td>
                  <td>{{ c.dataResgate | date: 'dd/MM/yy HH:mm' }}</td>
                  <td><span class="selo" [attr.data-status]="c.status">{{ c.status }}</span></td>
                </tr>
              } @empty {
                <tr><td colspan="3" class="muted">Você ainda não resgatou esta recompensa.</td></tr>
              }
            </tbody>
          </table>
        }
      }
    </section>
  `,
})
export class RecompensaDetalhe implements OnInit {
  /** Vem do parâmetro :id da rota (withComponentInputBinding). */
  readonly id = input.required<string>();

  private api = inject(ApiService);
  protected auth = inject(AuthService);

  protected r = signal<Recompensa | null>(null);
  protected cupons = signal<Cupom[]>([]);
  protected saldo = signal<number | null>(null);
  protected carregando = signal(true);
  protected resgatando = signal(false);
  protected msg = signal('');

  /** Admin vê tudo; parceiro só as próprias. */
  protected podeGerir = computed(() => {
    const r = this.r();
    const s = this.auth.sessao();
    return !!r && !!s && (s.role === 'ADMIN' || (s.role === 'PARTNER' && s.id === r.parceiroId));
  });

  protected motivoBloqueio = computed(() => {
    const r = this.r();
    if (!r) return '';
    if (!r.ativa) return 'Recompensa inativa';
    if (r.quantidadeEstoque <= 0) return 'Estoque esgotado';
    if ((this.saldo() ?? 0) < r.custoPontos) return 'Pontos insuficientes';
    return '';
  });

  protected podeResgatar = computed(() => !!this.r() && this.motivoBloqueio() === '');

  async ngOnInit() {
    await this.carregar();
  }

  async resgatar(r: Recompensa) {
    if (!confirm(`Trocar ${r.custoPontos} pontos por "${r.titulo}"?`)) return;
    this.resgatando.set(true);
    try {
      const c = await firstValueFrom(this.api.resgatar(r.id));
      this.msg.set(`Cupom gerado! Código: ${c.codigoValidacao}`);
      await this.carregar();
    } catch (e) {
      this.msg.set(mensagemErro(e));
    } finally {
      this.resgatando.set(false);
    }
  }

  private async carregar() {
    this.carregando.set(true);
    try {
      this.r.set(await firstValueFrom(this.api.recompensa(this.id())));
      if (this.auth.role() === 'CYCLIST') {
        const [perfil, cupons] = await Promise.all([
          firstValueFrom(this.api.meuPerfil()),
          firstValueFrom(this.api.meusCupons()),
        ]);
        this.saldo.set(perfil.saldoPontos ?? 0);
        this.cupons.set(cupons.filter((c) => c.recompensaId === this.id()));
      }
    } catch (e) {
      this.msg.set(mensagemErro(e));
    } finally {
      this.carregando.set(false);
    }
  }
}
