package com.biciclo.domain.metricas.dto;

import java.util.List;
import java.util.Map;

/**
 * Números do painel do admin.
 *
 * @param ciclistas           usuários com perfil CYCLIST
 * @param kmTotal             km somados dos trajetos APROVADOS
 * @param co2EvitadoKg        kmTotal × fator de emissão de um carro médio
 * @param cuponsResgatados    cupons emitidos (qualquer status)
 * @param cuponsUtilizados    cupons já validados pelo parceiro
 * @param trajetosAprovados   quantidade de trajetos aprovados
 * @param kmPorSemana         km aprovados por semana (segunda a domingo), da mais antiga à atual
 * @param alertasPorStatus    ABERTO / EM_ANALISE / RESOLVIDO, sempre com as três chaves
 * @param recompensasMaisResgatadas as que mais geraram cupons, em ordem decrescente
 */
public record MetricasResponse(
        long ciclistas,
        double kmTotal,
        double co2EvitadoKg,
        long cuponsResgatados,
        long cuponsUtilizados,
        long trajetosAprovados,
        List<Semana> kmPorSemana,
        Map<String, Long> alertasPorStatus,
        List<RecompensaResgatada> recompensasMaisResgatadas
) {
    /** @param inicio segunda-feira da semana, no formato yyyy-MM-dd */
    public record Semana(String inicio, double km, long trajetos) {
    }

    public record RecompensaResgatada(String recompensaId, String titulo, long resgates) {
    }
}
