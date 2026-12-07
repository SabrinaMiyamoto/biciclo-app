import { Injectable, computed, signal } from '@angular/core';
import { environment } from '../../environments/environment';

/** Evento que o Chrome/Edge/Android disparam quando o site pode ser instalado como app. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type ResultadoInstalacao = 'link' | 'instalado' | 'recusado' | 'instrucoes';

/**
 * Botão "Baixar o app".
 *
 * - Se environment.app.downloadUrl estiver preenchido (APK, Play Store, App Store...), o botão abre esse link.
 * - Senão, o próprio site é instalado como app (PWA): gratuito, sem loja. No Chrome, Edge e Android aparece
 *   a janela "Instalar"; no iPhone mostramos o passo a passo (Compartilhar → Adicionar à Tela de Início).
 */
@Injectable({ providedIn: 'root' })
export class InstalarApp {
  /** Mostra o passo a passo (navegador sem janela de instalação, como o Safari). */
  readonly ajuda = signal(false);
  private evento = signal<BeforeInstallPromptEvent | null>(null);
  readonly instalado = signal(
    typeof window !== 'undefined' &&
      (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true),
  );
  readonly urlDownload = environment.app.downloadUrl.trim();
  /** Esconde o botão quando o usuário já está dentro do app instalado. */
  readonly mostrarBotao = computed(() => !!this.urlDownload || !this.instalado());

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault(); // guardamos para abrir quando a pessoa clicar no botão
      this.evento.set(e as BeforeInstallPromptEvent);
    });
    window.addEventListener('appinstalled', () => {
      this.evento.set(null);
      this.instalado.set(true);
    });
  }

  ehIos() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  async baixar(): Promise<ResultadoInstalacao> {
    if (this.urlDownload) {
      window.open(this.urlDownload, '_blank', 'noopener');
      return 'link';
    }
    const e = this.evento();
    if (!e) return 'instrucoes';
    await e.prompt();
    const { outcome } = await e.userChoice;
    this.evento.set(null); // o evento só pode ser usado uma vez
    return outcome === 'accepted' ? 'instalado' : 'recusado';
  }
}
