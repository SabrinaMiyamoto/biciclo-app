package com.biciclo.domain.metricas;

import com.biciclo.common.enums.Role;
import com.biciclo.common.enums.StatusAlerta;
import com.biciclo.common.enums.StatusAnalise;
import com.biciclo.common.enums.StatusCupom;
import com.biciclo.domain.metricas.MetricasRepository.CupomResumo;
import com.biciclo.domain.metricas.MetricasRepository.TrajetoResumo;
import com.biciclo.domain.metricas.dto.MetricasResponse;
import com.biciclo.domain.metricas.dto.MetricasResponse.RecompensaResgatada;
import com.biciclo.domain.metricas.dto.MetricasResponse.Semana;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Monta o painel de métricas do admin a partir das coleções do Firestore.
 */
@Service
public class MetricasService {

    /**
     * kg de CO₂ por km que um carro a gasolina médio emitiria no mesmo trajeto
     * (~120 g/km, ordem de grandeza usada em calculadoras de emissão).
     */
    public static final double KG_CO2_POR_KM = 0.12;
    public static final int SEMANAS_PADRAO = 8;
    public static final int SEMANAS_MAX = 26;
    private static final int TOP_RECOMPENSAS = 5;
    static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    private final MetricasRepository repository;
    private final Clock clock;

    @Autowired
    public MetricasService(MetricasRepository repository) {
        this(repository, Clock.system(FUSO));
    }

    MetricasService(MetricasRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    public MetricasResponse calcular(int semanas) {
        int n = Math.max(1, Math.min(semanas, SEMANAS_MAX));

        long ciclistas = repository.roles().stream().filter(Role.CYCLIST.name()::equals).count();

        List<TrajetoResumo> aprovados = repository.trajetos().stream()
                .filter(t -> StatusAnalise.APROVADO.name().equals(t.status()))
                .toList();
        double km = aprovados.stream().mapToDouble(TrajetoResumo::distanciaMetros).sum() / 1000.0;

        List<CupomResumo> cupons = repository.cupons();
        long utilizados = cupons.stream().filter(c -> StatusCupom.UTILIZADO.name().equals(c.status())).count();

        return new MetricasResponse(
                ciclistas,
                umaCasa(km),
                umaCasa(km * KG_CO2_POR_KM),
                cupons.size(),
                utilizados,
                aprovados.size(),
                kmPorSemana(aprovados, n),
                alertasPorStatus(repository.statusAlertas()),
                maisResgatadas(cupons));
    }

    private List<Semana> kmPorSemana(List<TrajetoResumo> aprovados, int n) {
        LocalDate atual = LocalDate.now(clock).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate primeira = atual.minusWeeks(n - 1L);
        Map<LocalDate, double[]> porSemana = new LinkedHashMap<>(); // [metros, trajetos]
        for (int i = 0; i < n; i++) {
            porSemana.put(primeira.plusWeeks(i), new double[2]);
        }
        for (TrajetoResumo t : aprovados) {
            if (t.createdAt() == null) {
                continue;
            }
            LocalDate segunda = t.createdAt().toInstant().atZone(FUSO).toLocalDate()
                    .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            double[] soma = porSemana.get(segunda);
            if (soma != null) {
                soma[0] += t.distanciaMetros();
                soma[1]++;
            }
        }
        List<Semana> lista = new ArrayList<>(n);
        porSemana.forEach((inicio, soma) -> lista.add(new Semana(inicio.toString(), umaCasa(soma[0] / 1000.0), (long) soma[1])));
        return lista;
    }

    private Map<String, Long> alertasPorStatus(List<String> status) {
        Map<String, Long> mapa = new LinkedHashMap<>();
        for (StatusAlerta s : StatusAlerta.values()) {
            mapa.put(s.name(), 0L);
        }
        for (String s : status) {
            // Documento sem status conta como ABERTO, o padrão da entidade.
            mapa.computeIfPresent(s == null ? StatusAlerta.ABERTO.name() : s, (k, v) -> v + 1);
        }
        return mapa;
    }

    private List<RecompensaResgatada> maisResgatadas(List<CupomResumo> cupons) {
        Map<String, Long> contagem = cupons.stream()
                .filter(c -> c.recompensaId() != null)
                .collect(Collectors.groupingBy(CupomResumo::recompensaId, Collectors.counting()));
        if (contagem.isEmpty()) {
            return List.of();
        }
        Map<String, String> titulos = repository.titulosRecompensas();
        return contagem.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed().thenComparing(Map.Entry::getKey))
                .limit(TOP_RECOMPENSAS)
                .map(e -> new RecompensaResgatada(e.getKey(), titulos.getOrDefault(e.getKey(), "Recompensa removida"), e.getValue()))
                .toList();
    }

    private static double umaCasa(double v) {
        return Math.round(v * 10) / 10.0;
    }
}
