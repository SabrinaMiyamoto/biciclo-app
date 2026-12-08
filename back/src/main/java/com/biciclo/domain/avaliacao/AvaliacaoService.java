package com.biciclo.domain.avaliacao;

import com.biciclo.common.enums.Role;
import com.biciclo.common.enums.TipoAlvoAvaliacao;
import com.biciclo.common.exception.BusinessException;
import com.biciclo.common.exception.ResourceNotFoundException;
import com.biciclo.domain.avaliacao.dto.AvaliacaoRequest;
import com.biciclo.domain.avaliacao.dto.AvaliacaoResponse;
import com.biciclo.domain.avaliacao.dto.AvaliacoesResumoResponse;
import com.biciclo.domain.pontointeresse.PontoInteresse;
import com.biciclo.domain.pontointeresse.PontoInteresseRepository;
import com.biciclo.domain.usuario.Usuario;
import com.biciclo.domain.usuario.UsuarioRepository;
import com.biciclo.security.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.Date;
import java.util.List;

/**
 * Avaliações de pontos de interesse e de oficinas (RF da comunidade, vindo do protótipo).
 * Uma avaliação por usuário e alvo: avaliar de novo atualiza a anterior.
 */
@Service
public class AvaliacaoService {

    static final int LIMITE_LISTA = 50;

    private final AvaliacaoRepository repository;
    private final PontoInteresseRepository poiRepository;
    private final UsuarioRepository usuarioRepository;

    public AvaliacaoService(AvaliacaoRepository repository,
                            PontoInteresseRepository poiRepository,
                            UsuarioRepository usuarioRepository) {
        this.repository = repository;
        this.poiRepository = poiRepository;
        this.usuarioRepository = usuarioRepository;
    }

    public AvaliacoesResumoResponse listar(TipoAlvoAvaliacao alvoTipo, String alvoId) {
        String id = validarAlvoId(alvoId);
        List<Avaliacao> todas = repository.findByAlvo(chaveAlvo(alvoTipo, id));

        Double media = todas.isEmpty() ? null
                : Math.round(todas.stream().mapToInt(Avaliacao::getNota).average().orElse(0) * 10) / 10.0;

        List<AvaliacaoResponse> recentes = todas.stream()
                .sorted(maisRecentesPrimeiro())
                .limit(LIMITE_LISTA)
                .map(AvaliacaoResponse::from)
                .toList();

        return new AvaliacoesResumoResponse(alvoTipo, id, media, todas.size(), recentes);
    }

    public List<AvaliacaoResponse> minhas(String usuarioId) {
        return repository.findByUsuarioId(usuarioId).stream()
                .sorted(maisRecentesPrimeiro())
                .map(AvaliacaoResponse::from)
                .toList();
    }

    /** Cria a avaliação do usuário para o alvo ou substitui a que ele já tinha feito. */
    public AvaliacaoResponse avaliar(String usuarioId, AvaliacaoRequest request) {
        String alvoId = validarAlvoId(request.getAlvoId());
        if (request.getAlvoTipo() == TipoAlvoAvaliacao.POI) {
            PontoInteresse poi = poiRepository.findById(alvoId)
                    .orElseThrow(() -> new ResourceNotFoundException("Ponto de interesse não encontrado"));
            if (!Boolean.TRUE.equals(poi.getAtivo())) {
                throw new BusinessException(HttpStatus.UNPROCESSABLE_ENTITY, "Ponto de interesse desativado");
            }
        }
        Usuario usuario = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado"));

        String id = idDe(request.getAlvoTipo(), alvoId, usuarioId);
        Date agora = new Date();
        Avaliacao avaliacao = repository.findById(id).orElseGet(() -> {
            Avaliacao nova = new Avaliacao();
            nova.setId(id);
            nova.setCreatedAt(agora);
            return nova;
        });
        avaliacao.setAlvoTipo(request.getAlvoTipo());
        avaliacao.setAlvoId(alvoId);
        avaliacao.setAlvo(chaveAlvo(request.getAlvoTipo(), alvoId));
        avaliacao.setUsuarioId(usuarioId);
        avaliacao.setNomeUsuario(usuario.getNome());
        avaliacao.setNota(request.getNota());
        String comentario = request.getComentario() == null ? null : request.getComentario().trim();
        avaliacao.setComentario(comentario == null || comentario.isEmpty() ? null : comentario);
        avaliacao.setUpdatedAt(agora);

        return AvaliacaoResponse.from(repository.save(avaliacao));
    }

    /** O autor apaga a própria avaliação; o ADMIN apaga qualquer uma (moderação). */
    public void excluir(String id, UserPrincipal principal) {
        Avaliacao avaliacao = repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Avaliação não encontrada"));
        if (principal.role() != Role.ADMIN && !principal.id().equals(avaliacao.getUsuarioId())) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "Só o autor ou um admin pode apagar esta avaliação");
        }
        repository.deleteById(id);
    }

    static String chaveAlvo(TipoAlvoAvaliacao tipo, String alvoId) {
        return tipo.name() + ":" + alvoId;
    }

    static String idDe(TipoAlvoAvaliacao tipo, String alvoId, String usuarioId) {
        return chaveAlvo(tipo, alvoId) + ":" + usuarioId;
    }

    private static String validarAlvoId(String alvoId) {
        String id = alvoId == null ? "" : alvoId.trim();
        // "/" não é permitido em ids de documento do Firestore.
        if (id.isEmpty() || id.length() > 300 || id.contains("/")) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "alvoId inválido");
        }
        return id;
    }

    private static Comparator<Avaliacao> maisRecentesPrimeiro() {
        return Comparator.comparing(Avaliacao::getUpdatedAt,
                Comparator.nullsLast(Comparator.reverseOrder()));
    }
}
