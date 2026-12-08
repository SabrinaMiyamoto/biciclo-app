import { Injectable, computed, signal } from '@angular/core';

/**
 * Tema claro/escuro do site.
 * - Sem escolha salva, segue o sistema (Windows, macOS, celular) e muda junto com ele.
 * - O botão de sol/lua do topo troca o tema e guarda a escolha no navegador.
 * - Se a escolha ficar igual à do sistema, ela é apagada e o site volta a seguir o sistema.
 * O tema vai no atributo data-tema do <html>, que o styles.css usa para trocar as cores.
 */
export type Tema = 'claro' | 'escuro';

const CHAVE = 'biciclo.tema';
const COR_BARRA: Record<Tema, string> = { claro: '#1e6fd9', escuro: '#0e1726' };

const consulta = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

function lerEscolha(): Tema | null {
  try {
    const v = localStorage.getItem(CHAVE);
    return v === 'claro' || v === 'escuro' ? v : null;
  } catch {
    return null;
  }
}

const doSistema = signal<Tema>(consulta?.matches ? 'escuro' : 'claro');
const escolha = signal<Tema | null>(lerEscolha());

/** Tema em uso agora (escolha salva ou, sem ela, o do sistema). */
export const temaAtual = computed<Tema>(() => escolha() ?? doSistema());

/** Avisados quando o tema muda (o mapa do Google usa isso para trocar de cor). */
const ouvintes = new Set<(t: Tema) => void>();
export function aoMudarTema(cb: (t: Tema) => void): () => void {
  ouvintes.add(cb);
  return () => ouvintes.delete(cb);
}

let aplicado: Tema | null = null;
function aplicar() {
  const t = temaAtual();
  if (t === aplicado) return;
  aplicado = t;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset['tema'] = t;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COR_BARRA[t]);
  }
  ouvintes.forEach((cb) => cb(t));
}

consulta?.addEventListener('change', (e) => {
  doSistema.set(e.matches ? 'escuro' : 'claro');
  aplicar();
});
aplicar();

@Injectable({ providedIn: 'root' })
export class TemaService {
  readonly tema = temaAtual;
  readonly escuro = computed(() => temaAtual() === 'escuro');

  alternar() {
    const novo: Tema = temaAtual() === 'escuro' ? 'claro' : 'escuro';
    const seguirSistema = novo === doSistema();
    escolha.set(seguirSistema ? null : novo);
    try {
      if (seguirSistema) localStorage.removeItem(CHAVE);
      else localStorage.setItem(CHAVE, novo);
    } catch {
      /* navegador sem localStorage: vale só até fechar a aba */
    }
    aplicar();
  }
}
