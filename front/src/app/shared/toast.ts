import { Component, Injectable, inject, signal } from '@angular/core';

export type TipoToast = 'sucesso' | 'erro' | 'info';

interface Toast {
  id: number;
  tipo: TipoToast;
  titulo: string;
  texto?: string;
}

const ICONES: Record<TipoToast, string> = { sucesso: '✓', erro: '✕', info: 'i' };

/** Avisos rápidos no canto da tela. Uso: inject(ToastService).mostrar('sucesso', 'Título', 'detalhe'). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly lista = signal<Toast[]>([]);
  private proximoId = 1;

  mostrar(tipo: TipoToast, titulo: string, texto?: string, duracaoMs = 4500) {
    const id = this.proximoId++;
    this.lista.update((l) => [...l.slice(-2), { id, tipo, titulo, texto }]); // no máximo 3 na tela
    setTimeout(() => this.fechar(id), duracaoMs);
  }

  fechar(id: number) {
    this.lista.update((l) => l.filter((t) => t.id !== id));
  }
}

/** Fica uma vez só no App. */
@Component({
  selector: 'app-toasts',
  template: `
    <div class="toasts" aria-live="polite">
      @for (t of toast.lista(); track t.id) {
        <div class="toast" [attr.data-tipo]="t.tipo" [attr.role]="t.tipo === 'erro' ? 'alert' : 'status'">
          <span class="toast-icone" aria-hidden="true">{{ icones[t.tipo] }}</span>
          <div class="toast-corpo">
            <strong>{{ t.titulo }}</strong>
            @if (t.texto) { <small>{{ t.texto }}</small> }
          </div>
          <button type="button" class="toast-fechar" (click)="toast.fechar(t.id)" aria-label="Fechar aviso">×</button>
        </div>
      }
    </div>
  `,
  styles: `
    .toasts { position: fixed; top: 84px; right: 16px; z-index: 3000; display: flex; flex-direction: column; gap: 10px;
      width: min(360px, calc(100vw - 32px)); pointer-events: none; }
    .toast { pointer-events: auto; display: flex; align-items: flex-start; gap: 12px; background: var(--card); border: 1px solid var(--line);
      border-left: 4px solid var(--blue); border-radius: var(--radius); box-shadow: var(--shadow); padding: 12px 12px 12px 14px;
      animation: entrar 0.25s ease-out; }
    .toast[data-tipo='sucesso'] { border-left-color: var(--green); }
    .toast[data-tipo='erro'] { border-left-color: var(--red); }
    .toast-icone { flex-shrink: 0; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center;
      font-size: 13px; font-weight: 800; color: white; background: var(--blue); }
    .toast[data-tipo='sucesso'] .toast-icone { background: var(--green); }
    .toast[data-tipo='erro'] .toast-icone { background: var(--red); }
    .toast-corpo { flex: 1; min-width: 0; }
    .toast-corpo strong { display: block; font-size: 14px; color: var(--ink); }
    .toast-corpo small { display: block; font-size: 13px; color: var(--muted); margin-top: 2px; line-height: 1.4; }
    .toast-fechar { background: none; border: 0; font-size: 20px; line-height: 1; color: var(--muted); cursor: pointer; padding: 0 2px; }
    @keyframes entrar { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
  `,
})
export class Toasts {
  protected toast = inject(ToastService);
  protected icones = ICONES;
}
