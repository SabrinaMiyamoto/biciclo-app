package com.biciclo.domain.metricas;

import com.biciclo.common.firestore.FirestoreUtils;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.QuerySnapshot;
import org.springframework.stereotype.Repository;

import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Leituras "magras" para o painel de métricas do admin: cada consulta busca só
 * os campos necessários (select), sem índices compostos. Para o volume de um
 * projeto acadêmico isso basta; num app grande o ideal seria manter contadores
 * agregados atualizados a cada evento.
 */
@Repository
public class MetricasRepository {

    /** Um trajeto reduzido ao que o painel usa. */
    public record TrajetoResumo(String status, double distanciaMetros, Date createdAt) {
    }

    /** Um cupom reduzido ao que o painel usa. */
    public record CupomResumo(String recompensaId, String status) {
    }

    private final Firestore firestore;

    public MetricasRepository(Firestore firestore) {
        this.firestore = firestore;
    }

    /** Valores do campo "role" de todos os usuários (um item por usuário). */
    public List<String> roles() {
        return campo("usuarios", "role", doc -> doc.getString("role"));
    }

    public List<TrajetoResumo> trajetos() {
        QuerySnapshot snap = FirestoreUtils.await(firestore.collection("trajetos")
                .select("statusAnalise", "distanciaMetros", "createdAt").get());
        return snap.getDocuments().stream().map(doc -> {
            Double metros = doc.getDouble("distanciaMetros");
            return new TrajetoResumo(doc.getString("statusAnalise"), metros == null ? 0 : metros, doc.getDate("createdAt"));
        }).toList();
    }

    public List<CupomResumo> cupons() {
        QuerySnapshot snap = FirestoreUtils.await(firestore.collection("cupons")
                .select("recompensaId", "status").get());
        return snap.getDocuments().stream()
                .map(doc -> new CupomResumo(doc.getString("recompensaId"), doc.getString("status")))
                .toList();
    }

    /** Status de todos os alertas (um item por alerta). */
    public List<String> statusAlertas() {
        return campo("alertas_infraestrutura", "status", doc -> doc.getString("status"));
    }

    /** Título de cada recompensa, por id (inclui as inativas). */
    public Map<String, String> titulosRecompensas() {
        QuerySnapshot snap = FirestoreUtils.await(firestore.collection("recompensas").select("titulo").get());
        return snap.getDocuments().stream().collect(Collectors.toMap(
                DocumentSnapshot::getId,
                doc -> doc.getString("titulo") == null ? doc.getId() : doc.getString("titulo")));
    }

    private List<String> campo(String colecao, String campo, Function<DocumentSnapshot, String> leitor) {
        QuerySnapshot snap = FirestoreUtils.await(firestore.collection(colecao).select(campo).get());
        return snap.getDocuments().stream().map(leitor::apply).toList();
    }
}
