package com.biciclo.domain.conquista;

import com.biciclo.common.enums.CriterioConquista;
import com.google.cloud.firestore.annotation.DocumentId;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.Date;
import java.util.List;

/**
 * Bônus que o ciclista reivindica uma única vez e que SOMA pontos ao saldo
 * (o oposto da Recompensa, que cobra pontos e gera cupom).
 */
@Getter
@Setter
@NoArgsConstructor
public class Conquista {
    @DocumentId
    private String id;
    private String titulo;
    private String descricao;
    private Integer pontos;
    private CriterioConquista criterio;
    /** Só DISTANCIA_TOTAL: km somados em trajetos aprovados. */
    private Double metaKm;
    /** Só USUARIO: e-mails (minúsculos) que podem reivindicar. */
    private List<String> emails = new ArrayList<>();
    private Boolean ativa = true;
    private Date createdAt;
}
