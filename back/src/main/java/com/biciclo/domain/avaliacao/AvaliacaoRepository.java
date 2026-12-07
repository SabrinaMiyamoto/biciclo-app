package com.biciclo.domain.avaliacao;

import com.biciclo.common.firestore.FirestoreUtils;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.QuerySnapshot;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class AvaliacaoRepository {

    private static final String COLLECTION = "avaliacoes";

    private final Firestore firestore;

    public AvaliacaoRepository(Firestore firestore) {
        this.firestore = firestore;
    }

    /** O id precisa vir preenchido (ver {@link AvaliacaoService#idDe}). */
    public Avaliacao save(Avaliacao avaliacao) {
        FirestoreUtils.await(firestore.collection(COLLECTION).document(avaliacao.getId()).set(avaliacao));
        return avaliacao;
    }

    public Optional<Avaliacao> findById(String id) {
        DocumentSnapshot doc = FirestoreUtils.await(firestore.collection(COLLECTION).document(id).get());
        return doc.exists() ? Optional.of(doc.toObject(Avaliacao.class)) : Optional.empty();
    }

    public void deleteById(String id) {
        FirestoreUtils.await(firestore.collection(COLLECTION).document(id).delete());
    }

    /** Todas as avaliações de um alvo (a ordenação é feita no service). */
    public List<Avaliacao> findByAlvo(String alvo) {
        return listar("alvo", alvo);
    }

    public List<Avaliacao> findByUsuarioId(String usuarioId) {
        return listar("usuarioId", usuarioId);
    }

    private List<Avaliacao> listar(String campo, String valor) {
        QuerySnapshot snapshot = FirestoreUtils.await(
                firestore.collection(COLLECTION).whereEqualTo(campo, valor).get());
        return snapshot.getDocuments().stream()
                .map(doc -> doc.toObject(Avaliacao.class))
                .toList();
    }
}
