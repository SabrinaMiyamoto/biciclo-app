import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { tokenExpirado } from './core/auth.service';
import { DistanciaPipe, DuracaoPipe } from './shared/formatos';
import { PainelMetricas, escalaRedonda } from './shared/painel-metricas';
import { Metricas } from './core/models';
import { TemaService } from './shared/tema';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  it('mostra o botão Entrar quando não há sessão', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.nav-cta')?.textContent).toContain('Entrar');
  });
});

describe('formatos', () => {
  it('formata distância', () => {
    const p = new DistanciaPipe();
    expect(p.transform(850)).toBe('850 m');
    expect(p.transform(1113.2)).toBe('1,11 km');
  });

  it('formata duração', () => {
    const p = new DuracaoPipe();
    expect(p.transform(754)).toBe('12 min 34 s');
    expect(p.transform(3900)).toBe('1 h 5 min');
  });
});

describe('tokenExpirado', () => {
  const jwt = (exp: number) => `x.${btoa(JSON.stringify({ exp }))}.y`;
  it('detecta token vencido e válido', () => {
    expect(tokenExpirado(jwt(Date.now() / 1000 - 60))).toBe(true);
    expect(tokenExpirado(jwt(Date.now() / 1000 + 3600))).toBe(false);
    expect(tokenExpirado('lixo')).toBe(true);
  });
});

describe('PainelMetricas', () => {
  registerLocaleData(localePt);
  const dados: Metricas = {
    ciclistas: 12, kmTotal: 1234.5, co2EvitadoKg: 148.1, cuponsResgatados: 9, cuponsUtilizados: 4, trajetosAprovados: 80,
    kmPorSemana: [
      { inicio: '2026-11-23', km: 40, trajetos: 5 },
      { inicio: '2026-11-30', km: 0, trajetos: 0 },
      { inicio: '2026-12-07', km: 72.4, trajetos: 9 },
    ],
    alertasPorStatus: { ABERTO: 3, EM_ANALISE: 1, RESOLVIDO: 4 },
    recompensasMaisResgatadas: [
      { recompensaId: 'a', titulo: 'Café grátis', resgates: 6 },
      { recompensaId: 'b', titulo: 'Revisão da bike', resgates: 3 },
    ],
  };

  it('mostra os números, as semanas, os alertas e o ranking', async () => {
    await TestBed.configureTestingModule({ imports: [PainelMetricas], providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }] }).compileComponents();
    const fixture = TestBed.createComponent(PainelMetricas);
    fixture.componentRef.setInput('dados', dados);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const kpis = [...el.querySelectorAll('.kpi strong')].map((e) => e.textContent?.replace(/\s+/g, ' ').trim());
    expect(kpis).toEqual(['12', '1.234,5 km', '148,1 kg', '9']);
    expect(el.querySelectorAll('.coluna').length).toBe(3);
    expect(el.querySelectorAll('.barra.vazia').length).toBe(1);
    expect(el.querySelector('.coluna:last-child .rotulo')?.textContent).toContain('Atual');
    expect([...el.querySelectorAll('.status b')].map((e) => e.textContent)).toEqual(['3', '1', '4']);
    expect(el.querySelector('.ranking li')?.textContent).toContain('Café grátis');
  });

  it('avisa quando troca o período e quando pede para ver os alertas', async () => {
    await TestBed.configureTestingModule({ imports: [PainelMetricas], providers: [{ provide: LOCALE_ID, useValue: 'pt-BR' }] }).compileComponents();
    const fixture = TestBed.createComponent(PainelMetricas);
    fixture.componentRef.setInput('dados', dados);
    const semanas: number[] = [];
    let viuAlertas = false;
    fixture.componentInstance.trocarSemanas.subscribe((n) => semanas.push(n));
    fixture.componentInstance.verAlertas.subscribe(() => (viuAlertas = true));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelectorAll('.chips button')[2] as HTMLButtonElement).click();
    (el.querySelector('.cartao .link') as HTMLButtonElement).click();
    expect(semanas).toEqual([12]);
    expect(viuAlertas).toBe(true);
  });

  it('escolhe um topo redondo para o eixo', () => {
    expect(escalaRedonda(0)).toEqual({ max: 10, ticks: [0, 5, 10] });
    expect(escalaRedonda(72.4)).toEqual({ max: 80, ticks: [0, 40, 80] });
    expect(escalaRedonda(110.2)).toEqual({ max: 120, ticks: [0, 60, 120] });
    expect(escalaRedonda(230)).toEqual({ max: 250, ticks: [0, 125, 250] });
    expect(escalaRedonda(3)).toEqual({ max: 3, ticks: [0, 1.5, 3] });
  });
});

describe('TemaService', () => {
  it('troca o tema no botão, guarda a escolha e volta a seguir o sistema', () => {
    localStorage.clear();
    const tema = TestBed.inject(TemaService);
    const inicial = tema.tema();
    tema.alternar();
    expect(tema.tema()).not.toBe(inicial);
    expect(document.documentElement.dataset['tema']).toBe(tema.tema());
    expect(localStorage.getItem('biciclo.tema')).toBe(tema.tema());
    tema.alternar();
    expect(tema.tema()).toBe(inicial);
    expect(localStorage.getItem('biciclo.tema')).toBeNull();
  });
});
