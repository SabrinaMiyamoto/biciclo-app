package com.biciclo.domain.conquista.dto;

import com.biciclo.common.enums.CriterioConquista;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Cadastro/edição de conquista pelo ADMIN. */
public record ConquistaRequest(
        @NotBlank @Size(max = 120) @Schema(example = "Primeiros 10 km") String titulo,
        @Size(max = 500) @Schema(example = "Some 10 km em trajetos aprovados.") String descricao,
        @NotNull @Schema(example = "50") Integer pontos,
        @NotNull @Schema(example = "DISTANCIA_TOTAL") CriterioConquista criterio,
        @Schema(description = "Obrigatório em DISTANCIA_TOTAL", example = "10") Double metaKm,
        @Schema(description = "Obrigatório em USUARIO", example = "[\"ciclista@exemplo.com\"]") List<String> emails,
        @Schema(description = "Vazio = ativa no cadastro e sem mudança na edição") Boolean ativa
) {}
