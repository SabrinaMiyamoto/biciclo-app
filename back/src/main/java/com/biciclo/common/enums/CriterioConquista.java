package com.biciclo.common.enums;

/** Regra que libera uma conquista para o ciclista reivindicar. */
public enum CriterioConquista {
    /** Soma dos trajetos aprovados atinge metaKm. */
    DISTANCIA_TOTAL,
    /** Só os e-mails listados na conquista podem reivindicar. */
    USUARIO
}
