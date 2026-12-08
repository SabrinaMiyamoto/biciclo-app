package com.biciclo.domain.conquista.dto;

import com.biciclo.common.enums.CriterioConquista;
import com.biciclo.domain.conquista.Conquista;

import java.util.Date;
import java.util.List;

/** Conquista completa, para a área admin (inclui os e-mails destinatários). */
public record ConquistaAdminResponse(
        String id,
        String titulo,
        String descricao,
        Integer pontos,
        CriterioConquista criterio,
        Double metaKm,
        List<String> emails,
        Boolean ativa,
        Date createdAt
) {
    public static ConquistaAdminResponse from(Conquista c) {
        return new ConquistaAdminResponse(c.getId(), c.getTitulo(), c.getDescricao(), c.getPontos(),
                c.getCriterio(), c.getMetaKm(), c.getEmails(), c.getAtiva(), c.getCreatedAt());
    }
}
