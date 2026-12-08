import { Component, inject, input } from '@angular/core';
import { InstalarApp } from './instalar-app';

/** Botão "Baixar o app". Quando o navegador não abre a instalação sozinho, mostra o passo a passo. */
@Component({
  selector: 'app-botao-baixar-app',
  template: `
    @if (app.mostrarBotao()) {
      <button type="button" [class]="classe()" (click)="clicar()">
        <span aria-hidden="true">⤓</span> Baixar o app
      </button>
    }
  `,
})
export class BotaoBaixarApp {
  protected app = inject(InstalarApp);
  /** Classes do botão (muda entre o menu do topo e a página inicial). */
  readonly classe = input('nav-baixar');

  async clicar() {
    const r = await this.app.baixar();
    if (r === 'instrucoes') this.app.ajuda.set(true);
  }
}

/** Passo a passo de instalação. Fica no App (fora do menu) para não sumir quando o menu fecha no celular. */
@Component({
  selector: 'app-ajuda-instalar',
  template: `
    @if (app.ajuda()) {
      <div class="modal-fundo" (click)="app.ajuda.set(false)">
        <div class="cartao modal" role="dialog" aria-modal="true" aria-labelledby="titulo-baixar" (click)="$event.stopPropagation()">
          <h3 id="titulo-baixar">Instale o Biciclo no seu celular</h3>
          @if (app.ehIos()) {
            <ol>
              <li>Abra este site no <strong>Safari</strong>.</li>
              <li>Toque em <strong>Compartilhar</strong> (o quadrado com a seta ↑).</li>
              <li>Escolha <strong>Adicionar à Tela de Início</strong> e confirme.</li>
            </ol>
          } @else {
            <ol>
              <li>Abra este site no <strong>Chrome</strong> (Android ou computador) ou no <strong>Edge</strong>.</li>
              <li>Abra o menu <strong>⋮</strong> do navegador.</li>
              <li>Toque em <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</li>
            </ol>
          }
          <p class="form-note">O app abre em tela cheia, com ícone próprio, e não ocupa espaço de loja.</p>
          <button type="button" class="button button-primary full" (click)="app.ajuda.set(false)">Entendi</button>
        </div>
      </div>
    }
  `,
})
export class AjudaInstalar {
  protected app = inject(InstalarApp);
}
