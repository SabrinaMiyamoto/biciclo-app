package com.biciclo.domain.conquista.dto;

import com.biciclo.common.enums.CriterioConquista;

/** Conquista do ponto de vista do ciclista logado. */
public record ConquistaResponse(
        String id,
        String titulo,
        String descricao,
        Integer pontos,
        CriterioConquista criterio,
        Double metaKm,
        /** Km já somados em trajetos aprovados (só DISTANCIA_TOTAL). */
        Double progressoKm,
        boolean reivindicada,
        boolean podeReivindicar
) {}
