import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService, DadosParceiro } from '../core/auth.service';
import { mensagemErro } from '../core/api.service';
import { Role } from '../core/models';
import { buscarEndereco } from '../shared/mapa';
import { TemaService } from '../shared/tema';

@Component({
  selector: 'app-entrar',
  imports: [FormsModule],
  template: `
    <section class="entrar-pagina">
      <div class="entrar-card">
        <header class="entrar-topo">
          <img class="entrar-logo" [src]="tema.escuro() ? 'logo-escuro.png' : 'logo.png'" alt="Biciclo Floripa" />
          <h1>{{ modo() === 'entrar' ? 'Bem-vindo de volta' : 'Crie sua conta' }}</h1>
          <p class="muted">
            {{ modo() === 'entrar'
              ? 'Entre para continuar pedalando e acumulando recompensas.'
              : 'Leva menos de um minuto. Escolha como quer participar.' }}
          </p>
        </header>

        <div class="segmento" role="tablist">
          <button type="button" role="tab" [class.ativo]="modo() === 'entrar'" (click)="trocarModo('entrar')">Entrar</button>
          <button type="button" role="tab" [class.ativo]="modo() === 'cadastrar'" (click)="trocarModo('cadastrar')">Criar conta</button>
        </div>

        @if (auth.firebaseNaoConfigurado) {
          <p class="aviso">Falta configurar o Firebase: preencha <code>apiKey</code> e <code>appId</code> em
            <code>src/environments/environment.ts</code> (veja o README).</p>
        }
        @if (expirou()) { <p class="aviso">Sua sessão expirou. Entre novamente.</p> }

        <form (ngSubmit)="enviar()">
          @if (modo() === 'cadastrar') {
            <label>Quero me cadastrar como</label>
            <div class="perfis">
              <button type="button" [class.ativo]="role === 'CYCLIST'" (click)="role = 'CYCLIST'">
                <span class="perfil-icone">🚴</span>
                <strong>Ciclista</strong>
                <small>Pedale e ganhe pontos</small>
              </button>
              <button type="button" [class.ativo]="role === 'PARTNER'" (click)="role = 'PARTNER'">
                <span class="perfil-icone">🏪</span>
                <strong>Parceiro</strong>
                <small>Ofereça recompensas</small>
              </button>
            </div>
            @if (role === 'PARTNER') {
              <label for="fantasia">Nome fantasia</label>
              <input id="fantasia" name="fantasia" [(ngModel)]="nomeFantasia" required />
              <div class="linha">
                <div>
                  <label for="cnpj">CNPJ</label>
                  <input id="cnpj" name="cnpj" [(ngModel)]="cnpj" placeholder="12.345.678/0001-90" required />
                </div>
                <div>
                  <label for="endereco">Endereço</label>
                  <input id="endereco" name="endereco" [(ngModel)]="endereco" placeholder="Rua, número, bairro" required />
                </div>
              </div>
            }
          }

          <button type="button" class="botao-google" (click)="google()" [disabled]="carregando()">
            <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/>
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
              <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/>
            </svg>
            {{ modo() === 'entrar' ? 'Entrar com Google' : 'Cadastrar com Google' }}
          </button>

          <div class="divisor"><span>ou com e-mail</span></div>

          @if (modo() === 'cadastrar') {
            <label for="nome">Nome</label>
            <input id="nome" name="nome" [(ngModel)]="nome" required maxlength="150" autocomplete="name" />
          }
          <label for="email">E-mail</label>
          <input id="email" name="email" type="email" [(ngModel)]="email" required autocomplete="email"
                 placeholder="voce@exemplo.com" />
          <label for="senha">Senha</label>
          <input id="senha" name="senha" type="password" [(ngModel)]="senha" required minlength="6"
                 [placeholder]="modo() === 'cadastrar' ? 'Mínimo de 6 caracteres' : ''"
                 [autocomplete]="modo() === 'entrar' ? 'current-password' : 'new-password'" />

          <button class="button button-primary full" [disabled]="carregando()">
            {{ carregando() ? 'Aguarde...' : modo() === 'entrar' ? 'Entrar' : 'Criar conta' }} <span>→</span>
          </button>
          @if (erro()) { <p class="erro" role="alert">{{ erro() }}</p> }
        </form>

        <p class="rodape muted">
          @if (modo() === 'entrar') {
            Ainda não tem conta? <button type="button" class="link" (click)="trocarModo('cadastrar')">Criar conta</button>
          } @else {
            Já tem conta? <button type="button" class="link" (click)="trocarModo('entrar')">Entrar</button>
          }
        </p>
      </div>
    </section>
  `,
  styles: `
    .entrar-pagina { background: radial-gradient(circle at 15% 15%, var(--green-soft) 0, transparent 35%), linear-gradient(160deg, var(--blue-soft), var(--paper) 75%); min-height: calc(100vh - 150px); display: grid; place-items: center; padding: 48px 16px; }
    .entrar-card { width: 100%; max-width: 440px; background: var(--card); border: 1px solid var(--line); border-radius: 16px;
      box-shadow: var(--shadow); padding: 36px 32px 28px; }
    .entrar-topo { text-align: center; margin-bottom: 24px; }
    .entrar-logo { width: 96px; height: auto; display: block; margin: 0 auto 4px; }
    .entrar-topo h1 { font-size: 28px; margin: 10px 0 8px; }
    .entrar-topo p { font-size: 14px; line-height: 1.6; margin: 0; }
    .segmento { display: grid; grid-template-columns: 1fr 1fr; background: var(--soft); border: 1px solid var(--line); border-radius: 8px; padding: 4px; margin-bottom: 20px; }
    .segmento button { border: 0; background: none; padding: 10px; border-radius: 6px; font-weight: 700; font-size: 13px; color: var(--muted); cursor: pointer; transition: 0.2s; }
    .segmento button.ativo { background: var(--card); color: var(--blue); box-shadow: 0 1px 4px rgba(20, 35, 58, 0.12); }
    .perfis { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .perfis button { border: 1px solid var(--line); background: var(--card); border-radius: 8px; padding: 14px 10px; cursor: pointer; text-align: center; transition: 0.2s; }
    .perfis button:hover { border-color: var(--blue); }
    .perfis button.ativo { border-color: var(--blue); background: var(--blue-soft); box-shadow: inset 0 0 0 1px var(--blue); }
    .perfil-icone { font-size: 22px; display: block; }
    .perfis strong { display: block; color: var(--ink); font-size: 14px; margin-top: 4px; }
    .perfis small { display: block; color: var(--muted); font-size: 11px; margin-top: 2px; }
    .botao-google { width: 100%; height: 46px; margin-top: 20px; display: flex; align-items: center; justify-content: center; gap: 12px;
      background: white; border: 1px solid #dadce0; border-radius: 6px; font-weight: 600; font-size: 14px; color: #3c4043; cursor: pointer; transition: 0.2s; }
    .botao-google:not(:disabled):hover { background: var(--soft); border-color: #c4ccd8; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08); }
    .botao-google:disabled { opacity: 0.5; cursor: not-allowed; }
    /* Botão do Google no tema escuro, nas cores que o próprio Google indica. */
    :host-context(html[data-tema='escuro']) .botao-google { background: #131314; border-color: #8e918f; color: #e3e3e3; }
    :host-context(html[data-tema='escuro']) .botao-google:not(:disabled):hover { background: #1f1f20; border-color: #c4c7c5; }
    .divisor { display: flex; align-items: center; gap: 12px; margin: 20px 0 4px; color: var(--muted); font-size: 12px; }
    .divisor::before, .divisor::after { content: ''; flex: 1; height: 1px; background: var(--line); }
    .button.full { margin-top: 22px; }
    .rodape { text-align: center; font-size: 13px; margin: 22px 0 0; }
    @media (max-width: 480px) {
      .entrar-card { padding: 28px 20px 22px; }
      .linha { grid-template-columns: 1fr; gap: 0; }
    }
  `,
})
export class Entrar {
  protected auth = inject(AuthService);
  protected tema = inject(TemaService);
  private router = inject(Router);

  /** Query params ?voltar=/rota e ?expirou=1 (ligados por withComponentInputBinding). */
  voltar = input<string>();
  expirou = input<string>();

  protected modo = signal<'entrar' | 'cadastrar'>('entrar');
  protected carregando = signal(false);
  protected erro = signal('');
  protected role: Role = 'CYCLIST';
  protected nome = '';
  protected email = '';
  protected senha = '';
  protected nomeFantasia = '';
  protected cnpj = '';
  protected endereco = '';

  protected trocarModo(modo: 'entrar' | 'cadastrar') {
    this.modo.set(modo);
    this.erro.set('');
  }

  async enviar() {
    await this.executar(async () => {
      if (this.modo() === 'entrar') return this.auth.entrarComEmail(this.email, this.senha);
      return this.auth.cadastrarComEmail(this.nome, this.email, this.senha, this.role, await this.dadosParceiro());
    });
  }

  async google() {
    await this.executar(async () =>
      this.modo() === 'entrar' ? this.auth.entrarComGoogle() : this.auth.cadastrarComGoogle(this.role, await this.dadosParceiro()),
    );
  }

  private async dadosParceiro(): Promise<DadosParceiro | undefined> {
    if (this.modo() !== 'cadastrar' || this.role !== 'PARTNER') return undefined;
    const local = await buscarEndereco(this.endereco);
    if (!local) throw new Error('O Google não encontrou esse endereço. Confira e tente de novo.');
    return { nomeFantasia: this.nomeFantasia, cnpj: this.cnpj, latitude: local.lat, longitude: local.lon };
  }

  private async executar(acao: () => Promise<{ role: Role }>) {
    this.carregando.set(true);
    this.erro.set('');
    try {
      const r = await acao();
      const destino = this.voltar() ?? (r.role === 'PARTNER' ? '/parceiro' : r.role === 'ADMIN' ? '/admin' : '/mapa');
      this.router.navigateByUrl(destino);
    } catch (e) {
      this.erro.set(mensagemErro(e));
    } finally {
      this.carregando.set(false);
    }
  }
}
