package com.biciclo.domain.conquista;

import com.biciclo.common.enums.TipoMovimento;
import com.biciclo.common.enums.TipoReferencia;
import com.biciclo.common.firestore.FirestoreUtils;
import com.biciclo.domain.extrato.ExtratoPontos;
import com.google.api.gax.rpc.AlreadyExistsException;
import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import org.springframework.stereotype.Repository;

import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Repository
public class ConquistaRepository {

    static final String COLLECTION = "conquistas";
    static final String COLECAO_REIVINDICADAS = "conquistas_reivindicadas";
    private static final String COLECAO_USUARIOS = "usuarios";
    private static final String COLECAO_EXTRATO = "extrato_pontos";

    private final Firestore firestore;

    public ConquistaRepository(Firestore firestore) {
        this.firestore = firestore;
    }

    public List<Conquista> findAtivas() {
        return FirestoreUtils.await(firestore.collection(COLLECTION).whereEqualTo("ativa", true).get())
                .getDocuments().stream().map(d -> d.toObject(Conquista.class)).toList();
    }

    public List<Conquista> findAll() {
        return FirestoreUtils.await(firestore.collection(COLLECTION).get())
                .getDocuments().stream().map(d -> d.toObject(Conquista.class)).toList();
    }

    public Optional<Conquista> findById(String id) {
        DocumentSnapshot doc = FirestoreUtils.await(firestore.collection(COLLECTION).document(id).get());
        return doc.exists() ? Optional.of(doc.toObject(Conquista.class)) : Optional.empty();
    }

    public Conquista save(Conquista conquista) {
        DocumentReference ref = conquista.getId() == null || conquista.getId().isBlank()
                ? firestore.collection(COLLECTION).document()
                : firestore.collection(COLLECTION).document(conquista.getId());
        conquista.setId(ref.getId());
        FirestoreUtils.await(ref.set(conquista));
        return conquista;
    }

    /** Ids das conquistas que o usuário já reivindicou. */
    public Set<String> idsReivindicadas(String usuarioId) {
        Set<String> ids = new HashSet<>();
        for (QueryDocumentSnapshot d : FirestoreUtils.await(firestore.collection(COLECAO_REIVINDICADAS)
                .whereEqualTo("usuarioId", usuarioId).select("conquistaId").get()).getDocuments()) {
            ids.add(d.getString("conquistaId"));
        }
        return ids;
    }

    static String idReivindicacao(String conquistaId, String usuarioId) {
        return conquistaId + "_" + usuarioId;
    }

    /**
     * Reivindica de forma atômica: revalida a conquista, grava o registro de
     * reivindicação (id fixo por conquista + usuário, então não duplica), soma o
     * saldo e registra a entrada no extrato, tudo na mesma transação.
     */
    public ResultadoReivindicacao reivindicar(String conquistaId, String usuarioId, String email,
                                              double distanciaMetros) {
        DocumentReference conquistaRef = firestore.collection(COLLECTION).document(conquistaId);
        DocumentReference usuarioRef = firestore.collection(COLECAO_USUARIOS).document(usuarioId);
        DocumentReference reivRef = firestore.collection(COLECAO_REIVINDICADAS)
                .document(idReivindicacao(conquistaId, usuarioId));
        try {
            return FirestoreUtils.await(firestore.runTransaction(tx -> {
                DocumentSnapshot conquistaDoc = FirestoreUtils.await(tx.get(conquistaRef));
                DocumentSnapshot reivDoc = FirestoreUtils.await(tx.get(reivRef));
                DocumentSnapshot usuarioDoc = FirestoreUtils.await(tx.get(usuarioRef));
                if (!conquistaDoc.exists()) {
                    return ResultadoReivindicacao.NAO_ENCONTRADA;
                }
                if (reivDoc.exists()) {
                    return ResultadoReivindicacao.JA_REIVINDICADA;
                }
                if (!usuarioDoc.exists()) {
                    return ResultadoReivindicacao.USUARIO_NAO_ENCONTRADO;
                }
                Conquista conquista = conquistaDoc.toObject(Conquista.class);
                if (!Boolean.TRUE.equals(conquista.getAtiva())) {
                    return ResultadoReivindicacao.INATIVA;
                }
                if (!ConquistaService.atingida(conquista, email, distanciaMetros)) {
                    return ResultadoReivindicacao.NAO_ATINGIDA;
                }

                Date agora = new Date();
                int pontos = conquista.getPontos();
                Long saldoDoc = usuarioDoc.getLong("saldoPontos");
                int saldo = saldoDoc == null ? 0 : saldoDoc.intValue();

                DocumentReference extratoRef = firestore.collection(COLECAO_EXTRATO).document();
                ExtratoPontos extrato = new ExtratoPontos();
                extrato.setId(extratoRef.getId());
                extrato.setCiclistaId(usuarioId);
                extrato.setTipoMovimento(TipoMovimento.ENTRADA);
                extrato.setQuantidade(pontos);
                extrato.setReferenciaTipo(TipoReferencia.CONQUISTA);
                extrato.setReferenciaId(conquistaId);
                extrato.setCreatedAt(agora);

                // create (e não set): se outra requisição gravar antes, a transação falha.
                tx.create(reivRef, Map.of("conquistaId", conquistaId, "usuarioId", usuarioId,
                        "pontos", pontos, "createdAt", agora));
                tx.update(usuarioRef, "saldoPontos", saldo + pontos);
                tx.set(extratoRef, extrato);
                return ResultadoReivindicacao.OK;
            }));
        } catch (AlreadyExistsException e) {
            return ResultadoReivindicacao.JA_REIVINDICADA;
        }
    }
}
