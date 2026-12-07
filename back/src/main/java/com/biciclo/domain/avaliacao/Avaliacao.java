package com.biciclo.domain.avaliacao;

import com.biciclo.common.enums.TipoAlvoAvaliacao;
import com.google.cloud.firestore.annotation.DocumentId;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.Date;

/**
 * Avaliação (nota de 1 a 5 e comentário) de um ponto de interesse ou de uma oficina.
 * Cada usuário tem no máximo uma avaliação por alvo: o id do documento é
 * montado com o alvo e o usuário, então avaliar de novo substitui a anterior.
 */
@Getter
@Setter
@NoArgsConstructor
public class Avaliacao {

    @DocumentId
    private String id;

    private TipoAlvoAvaliacao alvoTipo;

    private String alvoId;

    /** "POI:abc" ou "OFICINA:ChIJ...": campo único para buscar sem índice composto. */
    private String alvo;

    private String usuarioId;

    /** Nome do autor no momento da avaliação (evita consultar o usuário a cada listagem). */
    private String nomeUsuario;

    private Integer nota;

    private String comentario;

    private Date createdAt;

    private Date updatedAt;
}
