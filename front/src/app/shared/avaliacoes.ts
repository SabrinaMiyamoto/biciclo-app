import { Component, effect, inject, input, output, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, mensagemErro } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Avaliacao, AvaliacoesResumo, TipoAlvoAvaliacao } from '../core/models';

/**
 * Avaliações de um ponto do Biciclo (POI) ou de uma oficina do Google (placeId).
 * Mostra a média e a lista; ciclistas logados podem dar nota de 1 a 5 e comentar.
 * Uma avaliação por ciclista e alvo: enviar de novo substitui a anterior.
 */
@Component({
  selector: 'app-avaliacoes',
  imports: [DatePipe, DecimalPipe, FormsModule, RouterLink],
  template: `
    <div class="avaliacoes">
      <div class="avaliacoes-topo">
        <div>
          <span class="eyebrow">AVALIAÇÕES</span>
          <h3>{{ titulo() }}</h3>
        </div>
        <button type="button" class="link" (click)="fechar.emit()" aria-label="Fechar">✕</button>
      </div>

      @if (resumo(); as r) {
        <p class="media">
          @if (r.media !== null) {
            <span class="estrelas" [attr.aria-label]="r.media + ' de 5'">{{ estrelas(r.media) }}</span>
            <strong>{{ r.media | number: '1.1-1' }}</strong> · {{ r.total }} avaliação(ões)
          } @else {
            Ainda sem avaliações. Seja o primeiro!
          }
        </p>
      } @else if (!msg()) {
        <p class="muted">Carregando...</p>
      }

      @if (auth.role() === 'CYCLIST') {
        <form (ngSubmit)="enviar()" class="avaliar">
          <div class="seletor-estrelas" role="radiogroup" aria-label="Sua nota">
            @for (n of [1, 2, 3, 4, 5]; track n) {
              <button type="button" role="radio" [attr.aria-checked]="nota() === n" [class.ativa]="n <= nota()"
                (click)="nota.set(n)" [attr.aria-label]="n + ' estrela(s)'">★</button>
            }
          </div>
          <textarea name="comentario" [(ngModel)]="comentario" maxlength="500" rows="2"
            placeholder="Comentário (opcional)"></textarea>
          <button class="button button-primary full" [disabled]="!nota() || enviando()">
            {{ minha() ? 'Atualizar minha avaliação' : 'Enviar avaliação' }} <span>→</span>
          </button>
        </form>
      } @else if (!auth.logado()) {
        <p class="form-note"><a routerLink="/entrar">Entre como ciclista</a> para avaliar.</p>
      }
      @if (msg()) { <p class="form-note">{{ msg() }}</p> }

      <ul class="lista-avaliacoes">
        @for (a of resumo()?.avaliacoes ?? []; track a.id) {
          <li>
            <div>
              <span class="estrelas">{{ estrelas(a.nota) }}</span>
              <strong>{{ a.nomeUsuario || 'Ciclista' }}</strong>
              <small>{{ (a.updatedAt || a.createdAt) | date: 'dd/MM/yy' }}</small>
            </div>
            @if (a.comentario) { <p>{{ a.comentario }}</p> }
            @if (podeApagar(a)) {
              <button type="button" class="link" (click)="apagar(a)">Apagar</button>
            }
          </li>
        }
      </ul>
    </div>
  `,
})
export class Avaliacoes {
  private api = inject(ApiService);
  protected auth = inject(AuthService);

  readonly alvoTipo = input.required<TipoAlvoAvaliacao>();
  readonly alvoId = input.required<string>();
  readonly titulo = input<string>('');
  /** Avisa a tela para esconder o painel. */
  readonly fechar = output<void>();

  protected resumo = signal<AvaliacoesResumo | null>(null);
  protected minha = signal<Avaliacao | null>(null);
  protected nota = signal(0);
  protected comentario = '';
  protected enviando = signal(false);
  protected msg = signal('');

  constructor() {
    effect(() => {
      // Recarrega sempre que muda o alvo.
      this.carregar(this.alvoTipo(), this.alvoId());
    });
  }

  protected estrelas(n: number) {
    const cheias = Math.round(n);
    return '★'.repeat(cheias) + '☆'.repeat(5 - cheias);
  }

  protected podeApagar(a: Avaliacao) {
    const s = this.auth.sessao();
    return !!s && (s.role === 'ADMIN' || s.id === a.usuarioId);
  }

  private async carregar(tipo: TipoAlvoAvaliacao, id: string) {
    this.resumo.set(null);
    this.msg.set('');
    try {
      const r = await firstValueFrom(this.api.avaliacoes(tipo, id));
      if (tipo !== this.alvoTipo() || id !== this.alvoId()) return; // o usuário já clicou em outro ponto
      this.resumo.set(r);
      const eu = this.auth.sessao()?.id;
      const minha = r.avaliacoes.find((a) => a.usuarioId === eu) ?? null;
      this.minha.set(minha);
      this.nota.set(minha?.nota ?? 0);
      this.comentario = minha?.comentario ?? '';
    } catch (e) {
      this.msg.set(mensagemErro(e));
    }
  }

  protected async enviar() {
    this.enviando.set(true);
    this.msg.set('');
    try {
      await firstValueFrom(this.api.avaliar({
        alvoTipo: this.alvoTipo(),
        alvoId: this.alvoId(),
        nota: this.nota(),
        comentario: this.comentario.trim() || undefined,
      }));
      await this.carregar(this.alvoTipo(), this.alvoId());
      this.msg.set('Obrigado por avaliar!');
    } catch (e) {
      this.msg.set(mensagemErro(e));
    } finally {
      this.enviando.set(false);
    }
  }

  protected async apagar(a: Avaliacao) {
    if (!confirm('Apagar esta avaliação?')) return;
    try {
      await firstValueFrom(this.api.excluirAvaliacao(a.id));
      await this.carregar(this.alvoTipo(), this.alvoId());
    } catch (e) {
      this.msg.set(mensagemErro(e));
    }
  }
}
