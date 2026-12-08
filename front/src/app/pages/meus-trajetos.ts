import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService, mensagemErro } from '../core/api.service';
import { Trajeto } from '../core/models';
import { DistanciaPipe, DuracaoPipe } from '../shared/formatos';

/**
 * Histórico de trajetos do ciclista. Os trajetos são gravados no Mapa ("Iniciar trajeto"),
 * que envia o GPS para a API; ela calcula distância, velocidade e pontos
 * (10 por km, mínimo 200 m, máximo 60 km/h).
 */
@Component({
  selector: 'app-meus-trajetos',
  imports: [DatePipe, DecimalPipe, DistanciaPipe, DuracaoPipe, RouterLink],
  template: `
    <section class="section">
      <div class="section-heading">
        <div><span class="eyebrow">GAMIFICAÇÃO</span><h2>Meus <em>trajetos.</em></h2></div>
        <p>Trace a rota no mapa e toque em "Iniciar trajeto". Cada km aprovado vale 10 pontos
          (mínimo de 200 m e média abaixo de 60 km/h).</p>
      </div>

      <div class="resumo-trajetos">
        <div class="cartao"><strong>{{ totais().pontos }}</strong><small>pontos ganhos</small></div>
        <div class="cartao"><strong>{{ totais().distancia | distancia }}</strong><small>pedalados</small></div>
        <div class="cartao"><strong>{{ totais().aprovados }}</strong><small>trajetos aprovados</small></div>
        <a class="button button-primary" routerLink="/mapa">Traçar rota no mapa <span>→</span></a>
      </div>

      @if (msg()) { <p class="form-note">{{ msg() }}</p> }

      <table class="tabela">
        <thead><tr><th>Data</th><th>Distância</th><th>Tempo</th><th>Média</th><th>Pontos</th><th>Situação</th></tr></thead>
        <tbody>
          @for (t of trajetos(); track t.id) {
            <tr>
              <td>{{ t.createdAt | date: 'dd/MM/yy HH:mm' }}</td>
              <td>{{ t.distanciaMetros | distancia }}</td>
              <td>{{ t.duracaoSegundos | duracao }}</td>
              <td>{{ t.velocidadeMedia | number: '1.0-1' }} km/h</td>
              <td>{{ t.pontosGanhos }}</td>
              <td><span class="selo" [attr.data-status]="t.statusAnalise">{{ t.statusAnalise }}</span></td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="muted">Nenhum trajeto ainda. <a class="link" routerLink="/mapa">Trace sua primeira rota</a>.</td></tr>
          }
        </tbody>
      </table>
    </section>
  `,
})
export class MeusTrajetos implements OnInit {
  private api = inject(ApiService);
  protected trajetos = signal<Trajeto[]>([]);
  protected msg = signal('');
  protected totais = computed(() => {
    const aprovados = this.trajetos().filter((t) => t.statusAnalise === 'APROVADO');
    return {
      pontos: aprovados.reduce((s, t) => s + t.pontosGanhos, 0),
      distancia: aprovados.reduce((s, t) => s + t.distanciaMetros, 0),
      aprovados: aprovados.length,
    };
  });

  async ngOnInit() {
    try {
      this.trajetos.set(await firstValueFrom(this.api.meusTrajetos()));
    } catch (e) {
      this.msg.set(mensagemErro(e));
    }
  }
}
