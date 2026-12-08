package com.biciclo.domain.metricas;

import com.biciclo.domain.metricas.MetricasRepository.CupomResumo;
import com.biciclo.domain.metricas.MetricasRepository.TrajetoResumo;
import com.biciclo.domain.metricas.dto.MetricasResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.Date;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MetricasServiceTest {

    /** Quarta-feira, 9/12/2026, 10h em Florianópolis: semana atual começa na segunda 7/12. */
    private static final LocalDateTime AGORA = LocalDateTime.of(2026, 12, 9, 10, 0);

    @Mock
    private MetricasRepository repository;

    private MetricasService service;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(AGORA.atZone(MetricasService.FUSO).toInstant(), MetricasService.FUSO);
        service = new MetricasService(repository, clock);
    }

    @Test
    void calculaTotaisSoComTrajetosAprovados() {
        when(repository.roles()).thenReturn(Arrays.asList("CYCLIST", "CYCLIST", "ADMIN", "PARTNER", null));
        when(repository.trajetos()).thenReturn(List.of(
                trajeto("APROVADO", 5_000, AGORA),
                trajeto("APROVADO", 7_500, AGORA.minusDays(8)),
                trajeto("REJEITADO", 90_000, AGORA)));
        when(repository.cupons()).thenReturn(List.of());
        when(repository.statusAlertas()).thenReturn(List.of());

        MetricasResponse r = service.calcular(8);

        assertEquals(2, r.ciclistas());
        assertEquals(12.5, r.kmTotal());
        assertEquals(1.5, r.co2EvitadoKg()); // 12,5 km × 0,12 kg
        assertEquals(2, r.trajetosAprovados());
    }

    @Test
    void agrupaKmPorSemanaComecandoNaSegunda() {
        when(repository.roles()).thenReturn(List.of());
        when(repository.trajetos()).thenReturn(List.of(
                trajeto("APROVADO", 3_000, LocalDateTime.of(2026, 12, 7, 0, 30)),  // segunda: semana atual
                trajeto("APROVADO", 2_000, LocalDateTime.of(2026, 12, 6, 23, 59)), // domingo: semana anterior
                trajeto("APROVADO", 4_000, LocalDateTime.of(2026, 11, 30, 8, 0)), // segunda anterior
                trajeto("APROVADO", 9_000, LocalDateTime.of(2026, 10, 1, 8, 0)))); // fora da janela
        when(repository.cupons()).thenReturn(List.of());
        when(repository.statusAlertas()).thenReturn(List.of());

        List<MetricasResponse.Semana> semanas = service.calcular(3).kmPorSemana();

        assertEquals(3, semanas.size());
        assertEquals(new MetricasResponse.Semana("2026-11-23", 0, 0), semanas.get(0));
        assertEquals(new MetricasResponse.Semana("2026-11-30", 6.0, 2), semanas.get(1));
        assertEquals(new MetricasResponse.Semana("2026-12-07", 3.0, 1), semanas.get(2));
    }

    @Test
    void limitaQuantidadeDeSemanas() {
        when(repository.roles()).thenReturn(List.of());
        when(repository.trajetos()).thenReturn(List.of());
        when(repository.cupons()).thenReturn(List.of());
        when(repository.statusAlertas()).thenReturn(List.of());

        assertEquals(1, service.calcular(0).kmPorSemana().size());
        assertEquals(MetricasService.SEMANAS_MAX, service.calcular(500).kmPorSemana().size());
    }

    @Test
    void contaAlertasPorStatusComTodasAsChaves() {
        when(repository.roles()).thenReturn(List.of());
        when(repository.trajetos()).thenReturn(List.of());
        when(repository.cupons()).thenReturn(List.of());
        when(repository.statusAlertas()).thenReturn(Arrays.asList("ABERTO", "RESOLVIDO", "RESOLVIDO", null));

        Map<String, Long> alertas = service.calcular(8).alertasPorStatus();

        assertEquals(Map.of("ABERTO", 2L, "EM_ANALISE", 0L, "RESOLVIDO", 2L), alertas);
        assertEquals(List.of("ABERTO", "EM_ANALISE", "RESOLVIDO"), List.copyOf(alertas.keySet()));
    }

    @Test
    void ordenaRecompensasMaisResgatadasELimitaACinco() {
        when(repository.roles()).thenReturn(List.of());
        when(repository.trajetos()).thenReturn(List.of());
        when(repository.statusAlertas()).thenReturn(List.of());
        when(repository.cupons()).thenReturn(List.of(
                cupom("cafe", "UTILIZADO"), cupom("cafe", "PENDENTE"), cupom("cafe", "PENDENTE"),
                cupom("revisao", "UTILIZADO"), cupom("revisao", "PENDENTE"),
                cupom("a", "PENDENTE"), cupom("b", "PENDENTE"), cupom("c", "PENDENTE"), cupom("d", "PENDENTE")));
        when(repository.titulosRecompensas()).thenReturn(Map.of("cafe", "Café grátis", "revisao", "Revisão da bike"));

        MetricasResponse r = service.calcular(8);

        assertEquals(9, r.cuponsResgatados());
        assertEquals(2, r.cuponsUtilizados());
        assertEquals(5, r.recompensasMaisResgatadas().size());
        assertEquals(new MetricasResponse.RecompensaResgatada("cafe", "Café grátis", 3), r.recompensasMaisResgatadas().get(0));
        assertEquals(new MetricasResponse.RecompensaResgatada("revisao", "Revisão da bike", 2), r.recompensasMaisResgatadas().get(1));
        assertEquals("Recompensa removida", r.recompensasMaisResgatadas().get(2).titulo());
    }

    @Test
    void semCuponsNaoBuscaTitulos() {
        when(repository.roles()).thenReturn(List.of());
        when(repository.trajetos()).thenReturn(List.of());
        when(repository.cupons()).thenReturn(List.of());
        when(repository.statusAlertas()).thenReturn(List.of());

        assertTrue(service.calcular(8).recompensasMaisResgatadas().isEmpty());
        verify(repository, never()).titulosRecompensas();
    }

    private static TrajetoResumo trajeto(String status, double metros, LocalDateTime quando) {
        return new TrajetoResumo(status, metros, Date.from(quando.atZone(MetricasService.FUSO).toInstant()));
    }

    private static CupomResumo cupom(String recompensaId, String status) {
        return new CupomResumo(recompensaId, status);
    }
}
