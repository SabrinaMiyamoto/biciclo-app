package com.biciclo.domain.metricas;

import com.biciclo.domain.metricas.dto.MetricasResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Painel de métricas da área administrativa.
 */
@RestController
@Tag(name = "Admin - Métricas")
@RequestMapping("/api/v1/admin/metricas")
@PreAuthorize("hasRole('ADMIN')")
public class MetricasAdminController {

    private final MetricasService service;

    public MetricasAdminController(MetricasService service) {
        this.service = service;
    }

    @Operation(summary = "Números do painel do admin (ADMIN)",
            description = "Ciclistas, km pedalados, CO₂ evitado, cupons, km por semana, alertas por status "
                    + "e recompensas mais resgatadas. O CO₂ usa 0,12 kg por km (carro médio a gasolina).")
    @GetMapping
    public MetricasResponse metricas(
            @Parameter(description = "Quantas semanas no gráfico de km (1 a 26, padrão 8)")
            @RequestParam(defaultValue = "" + MetricasService.SEMANAS_PADRAO) int semanas) {
        return service.calcular(semanas);
    }
}
