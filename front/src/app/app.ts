import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { NOMES_ROLE } from './core/models';
import { AjudaInstalar, BotaoBaixarApp } from './shared/botao-baixar-app';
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
      <button class="menu-toggle" type="button" [class.aberto]="menu()" (click)="menu.set(!menu())"
        [attr.aria-label]="menu() ? 'Fechar menu' : 'Abrir menu'" [attr.aria-expanded]="menu()">
        <span></span><span></span><span></span>
      </button>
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
  protected menu = signal(false);
  protected nomes = NOMES_ROLE;
}
