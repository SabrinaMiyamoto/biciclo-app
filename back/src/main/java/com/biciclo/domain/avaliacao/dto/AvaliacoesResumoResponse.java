package com.biciclo.domain.avaliacao.dto;

import com.biciclo.common.enums.TipoAlvoAvaliacao;

import java.util.List;

/**
 * Avaliações de um alvo com a média.
 *
 * @param media       média das notas com uma casa decimal; null quando não há avaliações
 * @param total       quantidade de avaliações
 * @param avaliacoes  as mais recentes primeiro (no máximo 50)
 */
public record AvaliacoesResumoResponse(
        TipoAlvoAvaliacao alvoTipo,
        String alvoId,
        Double media,
        int total,
        List<AvaliacaoResponse> avaliacoes
) {
}
