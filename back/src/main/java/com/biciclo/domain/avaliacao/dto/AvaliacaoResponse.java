package com.biciclo.domain.avaliacao.dto;

import com.biciclo.common.enums.TipoAlvoAvaliacao;
import com.biciclo.domain.avaliacao.Avaliacao;

import java.time.Instant;

public record AvaliacaoResponse(
        String id,
        TipoAlvoAvaliacao alvoTipo,
        String alvoId,
        String usuarioId,
        String nomeUsuario,
        Integer nota,
        String comentario,
        Instant createdAt,
        Instant updatedAt
) {

    public static AvaliacaoResponse from(Avaliacao a) {
        return new AvaliacaoResponse(
                a.getId(),
                a.getAlvoTipo(),
                a.getAlvoId(),
                a.getUsuarioId(),
                a.getNomeUsuario(),
                a.getNota(),
                a.getComentario(),
                a.getCreatedAt() == null ? null : a.getCreatedAt().toInstant(),
                a.getUpdatedAt() == null ? null : a.getUpdatedAt().toInstant());
    }
}
