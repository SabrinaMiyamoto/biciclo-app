import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { ApiService, mensagemErro } from '../core/api.service';
import { Avaliacao, Extrato, NOMES_ROLE, Usuario } from '../core/models';

@Component({
  selector: 'app-perfil',
  imports: [DatePipe],
  template: `
    <section class="section estreita">
      @if (usuario(); as u) {
        <div class="cartao perfil">
          @if (u.fotoUrl) { <img [src]="u.fotoUrl" alt="" referrerpolicy="no-referrer" /> }
          <div>
            <h2>{{ u.nome }}</h2>
            <p class="muted">{{ u.email }} · {{ nomes[u.role] }}</p>
            @if (u.role === 'CYCLIST') { <p class="saldo">Saldo: <strong>{{ u.saldoPontos ?? 0 }} pontos</strong></p> }
          </div>
        </div>
      }
      @if (msg()) { <p class="aviso">{{ msg() }}</p> }

      <h3 class="subtitulo">Extrato de pontos</h3>
      <table class="tabela">
        <thead><tr><th>Data</th><th>Movimento</th><th>Origem</th><th>Pontos</th></tr></thead>
        <tbody>
          @for (e of extrato(); track e.id) {
            <tr>
              <td>{{ e.createdAt | date: 'dd/MM/yy HH:mm' }}</td>
              <td>{{ e.tipoMovimento === 'ENTRADA' ? 'Ganho' : 'Resgate' }}</td>
              <td>{{ e.referenciaTipo === 'TRAJETO' ? 'Trajeto' : e.referenciaTipo === 'CONQUISTA' ? 'Conquista' : 'Cupom' }}</td>
              <td [class.positivo]="e.tipoMovimento === 'ENTRADA'" [class.negativo]="e.tipoMovimento === 'SAIDA'">
                {{ e.tipoMovimento === 'ENTRADA' ? '+' : '−' }}{{ e.quantidade }}
              </td>
            </tr>
          } @empty {
            <tr><td colspan="4" class="muted">Sem movimentações.</td></tr>
          }
        </tbody>
      </table>

      @if (usuario()?.role === 'CYCLIST') {
        <h3 class="subtitulo">Minhas avaliações</h3>
        <table class="tabela">
          <thead><tr><th>Data</th><th>Local</th><th>Nota</th><th>Comentário</th><th></th></tr></thead>
          <tbody>
            @for (a of avaliacoes(); track a.id) {
              <tr>
                <td>{{ (a.updatedAt || a.createdAt) | date: 'dd/MM/yy' }}</td>
                <td>{{ a.alvoTipo === 'OFICINA' ? 'Oficina' : 'Ponto de apoio' }}</td>
                <td class="estrelas">{{ '★'.repeat(a.nota) }}{{ '☆'.repeat(5 - a.nota) }}</td>
                <td>{{ a.comentario || '—' }}</td>
                <td><button type="button" class="link" (click)="apagar(a)">Apagar</button></td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="muted">Você ainda não avaliou nenhum lugar. Clique num ponto do mapa para avaliar.</td></tr>
            }
          </tbody>
        </table>
      }
    </section>
  `,
})
export class Perfil implements OnInit {
  private api = inject(ApiService);
  protected nomes = NOMES_ROLE;
  protected usuario = signal<Usuario | null>(null);
  protected extrato = signal<Extrato[]>([]);
  protected avaliacoes = signal<Avaliacao[]>([]);
  protected msg = signal('');

  async ngOnInit() {
    try {
      const [u, e] = await Promise.all([firstValueFrom(this.api.meuPerfil()), firstValueFrom(this.api.meuExtrato())]);
      this.usuario.set(u);
      this.extrato.set(e);
      if (u.role === 'CYCLIST') this.avaliacoes.set(await firstValueFrom(this.api.minhasAvaliacoes()));
    } catch (e) {
      this.msg.set(mensagemErro(e));
    }
  }

  async apagar(a: Avaliacao) {
    if (!confirm('Apagar esta avaliação?')) return;
    try {
      await firstValueFrom(this.api.excluirAvaliacao(a.id));
      this.avaliacoes.update((l) => l.filter((x) => x.id !== a.id));
    } catch (e) {
      this.msg.set(mensagemErro(e));
    }
  }
}
