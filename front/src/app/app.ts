import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { NOMES_ROLE } from './core/models';
import { AjudaInstalar, BotaoBaixarApp } from './shared/botao-baixar-app';
import { TemaService } from './shared/tema';
import { Toasts } from './shared/toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BotaoBaixarApp, AjudaInstalar, Toasts],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/" (click)="menu.set(false)">
        <img class="brand-logo" src="logo-pin.png" alt="" width="36" height="46" />
        <span><strong>BICICLO</strong><small>Floripa</small></span>
      </a>
      <nav [class.open]="menu()" (click)="menu.set(false)">
        <a routerLink="/mapa" routerLinkActive="ativo">Mapa</a>
        <a routerLink="/recompensas" routerLinkActive="ativo">Recompensas</a>
        @switch (auth.role()) {
          @case ('CYCLIST') {
            <a routerLink="/meus-trajetos" routerLinkActive="ativo">Meus trajetos</a>
            <a routerLink="/alertas" routerLinkActive="ativo">Alertas</a>
          }
          @case ('PARTNER') {
            <a routerLink="/parceiro" routerLinkActive="ativo">Área do parceiro</a>
          }
          @case ('ADMIN') {
            <a routerLink="/parceiro" routerLinkActive="ativo">Recompensas (gerir)</a>
            <a routerLink="/admin" routerLinkActive="ativo">Administração</a>
          }
        }
        <app-botao-baixar-app />
        @if (auth.sessao(); as s) {
          <a routerLink="/perfil" routerLinkActive="ativo" class="nav-user">
            {{ s.nome || s.email }} <small>{{ nomes[s.role] }}</small>
          </a>
          <button class="link" (click)="auth.sair()">Sair</button>
        } @else {
          <a class="nav-cta" routerLink="/entrar">Entrar <span>↗</span></a>
        }
      </nav>
      <div class="topo-acoes">
        <!-- Sol no tema claro, lua no escuro; o clique troca o tema. -->
        <button class="botao-tema" type="button" (click)="tema.alternar()"
          [attr.aria-label]="tema.escuro() ? 'Tema escuro ativo. Mudar para o claro' : 'Tema claro ativo. Mudar para o escuro'"
          [attr.title]="tema.escuro() ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'">
          @if (tema.escuro()) {
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
            </svg>
          } @else {
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </svg>
          }
        </button>
        <button class="menu-toggle" type="button" [class.aberto]="menu()" (click)="menu.set(!menu())"
          [attr.aria-label]="menu() ? 'Fechar menu' : 'Abrir menu'" [attr.aria-expanded]="menu()">
          <span></span><span></span><span></span>
        </button>
      </div>
    </header>
    <main><router-outlet /></main>
    <app-ajuda-instalar />
    <app-toasts />
    <footer class="footer">
      <span>© 2026 Biciclo Floripa · Projeto acadêmico</span>
      <span>Mapa Google Maps · Clima Open-Meteo</span>
    </footer>
  `,
})
export class App {
  protected auth = inject(AuthService);
  protected tema = inject(TemaService);
  protected menu = signal(false);
  protected nomes = NOMES_ROLE;
}
