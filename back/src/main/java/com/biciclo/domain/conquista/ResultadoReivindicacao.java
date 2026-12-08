package com.biciclo.domain.conquista;

/**
 * Resultado interno da reivindicação. Evita lançar exceções dentro da transação
 * do Firestore: o service traduz em HTTP.
 */
enum ResultadoReivindicacao {
    OK,
    NAO_ENCONTRADA,
    USUARIO_NAO_ENCONTRADO,
    INATIVA,
    NAO_ATINGIDA,
    JA_REIVINDICADA
}
