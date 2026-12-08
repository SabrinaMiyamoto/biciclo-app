import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, mensagemErro } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Conquista, Cupom, Recompensa } from '../core/models';

@Component({
  selector: 'app-recompensas',
  imports: [DatePipe, DecimalPipe, RouterLink],
  template: `
    <section class="section">
      <div class="section-heading">
        <div><span class="eyebrow">PARCEIROS BICICLO</span><h2>Troque seus pontos por <em>recompensas.</em></h2></div>
        @if (saldo() !== null) { <p class="saldo">Seu saldo: <strong>{{ saldo() }} pontos</strong></p> }
      </div>
      @if (msg()) { <p class="aviso">{{ msg() }}</p> }

      @if (auth.role() === 'CYCLIST' && conquistas().length) {
        <h3 class="subtitulo">Conquistas</h3>
        <p class="muted">Bata as metas e reivindique pontos extras. Cada conquista vale uma vez.</p>
        <div class="grade conquistas">
          @for (c of conquistas(); track c.id) {
            <article class="support-card conquista" [class.feita]="c.reivindicada">
              <span class="card-tag">+{{ c.pontos }} PONTOS</span>
              <h3>🏅 {{ c.titulo }}</h3>
              @if (c.descricao) { <p>{{ c.descricao }}</p> }
              @if (c.criterio === 'DISTANCIA_TOTAL' && c.metaKm) {
                <div class="barra" role="progressbar" [attr.aria-valuenow]="c.progressoKm ?? 0" aria-valuemin="0" [attr.aria-valuemax]="c.metaKm">
                  <span [style.width.%]="percentual(c)"></span>
                </div>
                <small class="muted">{{ (c.progressoKm ?? 0) | number: '1.0-1' }} / {{ c.metaKm | number: '1.0-1' }} km</small>
              } @else {
                <small class="muted">🎁 Presente para você</small>
              }
              @if (c.reivindicada) {
                <button class="button button-ghost full" disabled>Reivindicada ✓</button>
              } @else {
                <button class="button button-primary full" (click)="reivindicar(c)"
                        [disabled]="!c.podeReivindicar || reivindicando() === c.id">
                  {{ c.podeReivindicar ? 'Reivindicar' : 'Meta ainda não atingida' }}
                </button>
              }
            </article>
          }
        </div>
        <h3 class="subtitulo">Trocar pontos</h3>
      }
      <div class="grade">
        @for (r of recompensas(); track r.id) {
          <article class="support-card">
            <span class="card-tag">{{ r.custoPontos }} PONTOS</span>
            <h3><a [routerLink]="['/recompensas', r.id]">{{ r.titulo }}</a></h3>
            <p>{{ r.descricao }}</p>
            <small class="muted">{{ r.quantidadeEstoque }} disponível(is)
              @if (r.dataExpiracao) { · até {{ r.dataExpiracao | date: 'dd/MM/yyyy' }} }</small>
            <a class="link" [routerLink]="['/recompensas', r.id]">Ver detalhes →</a>
            @if (auth.role() === 'CYCLIST') {
              <button class="button button-primary full" (click)="resgatar(r)"
                      [disabled]="resgatando() === r.id || (saldo() ?? 0) < r.custoPontos">
                {{ (saldo() ?? 0) < r.custoPontos ? 'Pontos insuficientes' : 'Resgatar' }}
              </button>
            } @else if (!auth.logado()) {
              <a class="button button-ghost full" routerLink="/entrar">Entre para resgatar</a>
            }
          </article>
        } @empty {
          <p class="muted">Nenhuma recompensa disponível no momento.</p>
        }
      </div>

      @if (auth.role() === 'CYCLIST') {
        <h3 class="subtitulo">Meus cupons</h3>
        <p class="muted">Mostre o código ao parceiro para ele validar.</p>
        <table class="tabela">
          <thead><tr><th>Recompensa</th><th>Código</th><th>Resgate</th><th>Situação</th></tr></thead>
          <tbody>
            @for (c of cupons(); track c.id) {
              <tr>
                <td>{{ titulo(c.recompensaId) }}</td>
                <td><code class="codigo">{{ c.codigoValidacao }}</code></td>
                <td>{{ c.dataResgate | date: 'dd/MM/yy HH:mm' }}</td>
                <td><span class="selo" [attr.data-status]="c.status">{{ c.status }}</span></td>
              </tr>
            } @empty {
              <tr><td colspan="4" class="muted">Você ainda não resgatou cupons.</td></tr>
            }
          </tbody>
        </table>
      }
    </section>
  `,
})
export class Recompensas implements OnInit {
  private api = inject(ApiService);
  protected auth = inject(AuthService);
  protected recompensas = signal<Recompensa[]>([]);
  protected cupons = signal<Cupom[]>([]);
  protected saldo = signal<number | null>(null);
  protected resgatando = signal<string | null>(null);
  protected conquistas = signal<Conquista[]>([]);
  protected reivindicando = signal<string | null>(null);
  protected msg = signal('');

  async ngOnInit() {
    await this.carregar();
  }

  /** O catálogo só lista recompensas ativas; cupons antigos podem apontar para outras. */
  titulo(id: string) {
    return this.recompensas().find((r) => r.id === id)?.titulo ?? 'Recompensa';
  }

  percentual(c: Conquista) {
    return c.metaKm ? Math.min(100, ((c.progressoKm ?? 0) / c.metaKm) * 100) : 0;
  }

  async reivindicar(c: Conquista) {
    this.reivindicando.set(c.id);
    try {
      await firstValueFrom(this.api.reivindicarConquista(c.id));
      await this.carregar();
      this.msg.set(`+${c.pontos} pontos! Conquista "${c.titulo}" reivindicada.`);
    } catch (e) {
      this.msg.set(mensagemErro(e));
    } finally {
      this.reivindicando.set(null);
    }
  }

  async resgatar(r: Recompensa) {
    if (!confirm(`Trocar ${r.custoPontos} pontos por "${r.titulo}"?`)) return;
    this.resgatando.set(r.id);
    try {
      const c = await firstValueFrom(this.api.resgatar(r.id));
      this.msg.set(`Cupom gerado! Código: ${c.codigoValidacao}`);
      await this.carregar();
    } catch (e) {
      this.msg.set(mensagemErro(e));
    } finally {
      this.resgatando.set(null);
    }
  }

  private async carregar() {
    try {
      this.recompensas.set(await firstValueFrom(this.api.recompensas()));
      if (this.auth.role() === 'CYCLIST') {
        // Independentes: se uma lista falhar (ex.: índice do Firestore faltando), as outras ainda aparecem.
        const [perfil, cupons, conquistas] = await Promise.allSettled([
          firstValueFrom(this.api.meuPerfil()),
          firstValueFrom(this.api.meusCupons()),
          firstValueFrom(this.api.conquistas()),
        ]);
        if (perfil.status === 'fulfilled') this.saldo.set(perfil.value.saldoPontos ?? 0);
        if (cupons.status === 'fulfilled') this.cupons.set(cupons.value);
        if (conquistas.status === 'fulfilled') this.conquistas.set(conquistas.value);
        const falha = [perfil, cupons, conquistas].find((r) => r.status === 'rejected');
        if (falha) this.msg.set(mensagemErro((falha as PromiseRejectedResult).reason));
      }
    } catch (e) {
      this.msg.set(mensagemErro(e));
    }
  }
}
