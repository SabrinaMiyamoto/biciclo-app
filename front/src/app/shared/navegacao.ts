import { Coord, distanciaMetros } from './mapa';

/** O que a tela mostra durante o trajeto (atualizado a cada nova posição do GPS). */
export interface EstadoTrajeto {
  posicao: Coord;
  /** Velocidade agora, em km/h. */
  velocidade: number;
  /** Velocidade média desde o início, em km/h. */
  media: number;
  percorrido: number; // metros
  restante: number; // metros até o destino, seguindo a rota
  tempoRestante: number; // segundos
  chegada: Date;
  decorrido: number; // segundos desde o início
  /** Mais de 60 m longe da rota traçada. */
  foraDaRota: boolean;
  chegou: boolean;
  /** Pedaço da rota que ainda falta (para redesenhar a linha). */
  linhaRestante: Coord[];
}

/** Movimentos menores que isso são ruído do GPS parado. */
const RUIDO_GPS_M = 3;
/** Acima disso (90 km/h) não é bicicleta: é um salto do GPS, e a leitura é ignorada. */
const SALTO_GPS_MS = 25;
const LONGE_DA_ROTA_M = 60;
const CHEGOU_M = 30;

/**
 * Acompanha uma pessoa seguindo uma rota: recebe as posições do GPS (ou da simulação) e
 * calcula velocidade, média, quanto falta e a hora prevista de chegada.
 */
export class AcompanhamentoRota {
  /** restanteDesde[i] = metros do ponto i da rota até o fim. */
  private readonly restanteDesde: number[];
  private indice = 0;
  private inicio?: number;
  private ultimo?: { p: Coord; t: number };
  private percorrido = 0;
  private velocidade = 0;

  /**
   * @param linha pontos da rota traçada
   * @param velocidadeRotaMs velocidade média prevista pelo Google (usada até haver dados da pessoa)
   */
  constructor(
    private readonly linha: Coord[],
    private readonly velocidadeRotaMs: number,
  ) {
    this.restanteDesde = new Array(linha.length).fill(0);
    for (let i = linha.length - 2; i >= 0; i--) {
      this.restanteDesde[i] = this.restanteDesde[i + 1] + distanciaMetros(linha[i], linha[i + 1]);
    }
  }

  /**
   * @param p posição atual
   * @param t instante da leitura (ms)
   * @param velocidadeGpsMs velocidade informada pelo GPS (m/s), se houver
   */
  atualizar(p: Coord, t: number, velocidadeGpsMs: number | null = null): EstadoTrajeto {
    this.inicio ??= t;
    if (this.ultimo) {
      const d = distanciaMetros(this.ultimo.p, p);
      const dt = (t - this.ultimo.t) / 1000;
      if (dt > 0 && d / dt > SALTO_GPS_MS) return this.estado(this.ultimo.p, t); // salto do GPS: ignora
      if (d >= RUIDO_GPS_M) this.percorrido += d;
      // Prefere a velocidade do GPS; sem ela, calcula pela distância entre leituras (suavizada).
      const calculada = dt > 0 ? (d >= RUIDO_GPS_M ? d / dt : 0) : this.velocidade;
      const nova = velocidadeGpsMs != null && velocidadeGpsMs >= 0 ? velocidadeGpsMs : calculada;
      this.velocidade = this.velocidade ? this.velocidade * 0.4 + nova * 0.6 : nova;
    } else if (velocidadeGpsMs != null && velocidadeGpsMs >= 0) {
      this.velocidade = velocidadeGpsMs;
    }
    this.ultimo = { p, t };
    return this.estado(p, t);
  }

  private estado(p: Coord, t: number): EstadoTrajeto {
    const decorrido = (t - this.inicio!) / 1000;
    const mediaMs = decorrido > 0 ? this.percorrido / decorrido : 0;

    // Trecho da rota mais perto de onde a pessoa está (só olha para frente, para não "voltar").
    let melhor = this.indice, menor = Infinity, projecao = this.linha[this.indice];
    const fim = Math.min(this.linha.length - 1, this.indice + 400);
    for (let i = this.indice; i < Math.max(fim, this.indice + 1) && i < this.linha.length; i++) {
      const q = i + 1 < this.linha.length ? projetar(p, this.linha[i], this.linha[i + 1]) : this.linha[i];
      const d = distanciaMetros(p, q);
      if (d < menor) { menor = d; melhor = i; projecao = q; }
    }
    this.indice = melhor;
    const proximo = Math.min(melhor + 1, this.linha.length - 1);
    const restante = menor + distanciaMetros(projecao, this.linha[proximo]) + this.restanteDesde[proximo];

    // Até ter 30 s e 100 m de dados reais, usa a velocidade média prevista pelo Google.
    const temDados = decorrido >= 30 && this.percorrido >= 100 && mediaMs > 0.5;
    const ritmo = temDados ? mediaMs : this.velocidadeRotaMs;
    const tempoRestante = ritmo > 0 ? restante / ritmo : 0;

    return {
      posicao: p,
      velocidade: this.velocidade * 3.6,
      media: mediaMs * 3.6,
      percorrido: this.percorrido,
      restante,
      tempoRestante,
      chegada: new Date(Date.now() + tempoRestante * 1000),
      decorrido,
      foraDaRota: menor > LONGE_DA_ROTA_M,
      chegou: restante <= CHEGOU_M,
      linhaRestante: [p, ...this.linha.slice(proximo)],
    };
  }
}

/** Ponto do segmento a-b mais perto de p (aproximação plana, ótima para distâncias de cidade). */
function projetar(p: Coord, a: Coord, b: Coord): Coord {
  const k = Math.cos((a.lat * Math.PI) / 180);
  const ax = a.lng * k, ay = a.lat, bx = b.lng * k, by = b.lat, px = p.lng * k, py = p.lat;
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const f = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f };
}

/**
 * Posições falsas andando pela rota, para testar sem sair pedalando (environment.permitirSimulacao).
 * Cada passo avança `segundosPorPasso` de tempo "simulado" a uma velocidade entre 14 e 24 km/h.
 */
export function* simularPercurso(linha: Coord[], segundosPorPasso = 10): Generator<{ p: Coord; t: number; velocidadeMs: number }> {
  let t = Date.now();
  let i = 0;
  let atual = linha[0];
  while (i < linha.length - 1) {
    const velocidadeMs = (14 + Math.random() * 10) / 3.6;
    let falta = velocidadeMs * segundosPorPasso;
    while (falta > 0 && i < linha.length - 1) {
      const prox = linha[i + 1];
      const d = distanciaMetros(atual, prox);
      if (d <= falta) { falta -= d; atual = prox; i++; }
      else {
        const f = falta / d;
        atual = { lat: atual.lat + (prox.lat - atual.lat) * f, lng: atual.lng + (prox.lng - atual.lng) * f };
        falta = 0;
      }
    }
    t += segundosPorPasso * 1000;
    yield { p: atual, t, velocidadeMs };
  }
}
