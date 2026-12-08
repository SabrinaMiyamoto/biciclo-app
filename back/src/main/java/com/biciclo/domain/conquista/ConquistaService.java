package com.biciclo.domain.conquista;

import com.biciclo.common.enums.CriterioConquista;
import com.biciclo.common.exception.BusinessException;
import com.biciclo.common.exception.ResourceNotFoundException;
import com.biciclo.domain.conquista.dto.ConquistaAdminResponse;
import com.biciclo.domain.conquista.dto.ConquistaRequest;
import com.biciclo.domain.conquista.dto.ConquistaResponse;
import com.biciclo.domain.trajeto.TrajetoRepository;
import com.biciclo.security.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;

/**
 * Conquistas: o ciclista reivindica pontos uma única vez por conquista, quando
 * atinge a distância total pedida ou quando a conquista é destinada ao e-mail dele.
 */
@Service
public class ConquistaService {

    private final ConquistaRepository repository;
    private final TrajetoRepository trajetoRepository;

    public ConquistaService(ConquistaRepository repository, TrajetoRepository trajetoRepository) {
        this.repository = repository;
        this.trajetoRepository = trajetoRepository;
    }

    /** Conquistas ativas que o ciclista pode ver, com o progresso dele. */
    public List<ConquistaResponse> listar(UserPrincipal principal) {
        String email = normalizar(principal.email());
        List<Conquista> visiveis = repository.findAtivas().stream()
                .filter(c -> visivelPara(c, email))
                .sorted(ordem())
                .toList();
        if (visiveis.isEmpty()) {
            return List.of();
        }
        Set<String> reivindicadas = repository.idsReivindicadas(principal.id());
        double distancia = trajetoRepository.somaDistanciaAprovadaMetros(principal.id());
        return visiveis.stream()
                .map(c -> resposta(c, email, distancia, reivindicadas.contains(c.getId())))
                .toList();
    }

    public ConquistaResponse reivindicar(String id, UserPrincipal principal) {
        String email = normalizar(principal.email());
        Conquista conquista = repository.findById(id)
                .filter(c -> visivelPara(c, email))
                .orElseThrow(() -> new ResourceNotFoundException("Conquista não encontrada"));
        double distancia = trajetoRepository.somaDistanciaAprovadaMetros(principal.id());

        ResultadoReivindicacao resultado = repository.reivindicar(id, principal.id(), email, distancia);
        return switch (resultado) {
            case OK -> resposta(conquista, email, distancia, true);
            case NAO_ENCONTRADA -> throw new ResourceNotFoundException("Conquista não encontrada");
            case USUARIO_NAO_ENCONTRADO -> throw new ResourceNotFoundException("Usuário não encontrado");
            case JA_REIVINDICADA -> throw new BusinessException(HttpStatus.CONFLICT,
                    "Você já reivindicou esta conquista");
            case INATIVA -> throw new BusinessException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Esta conquista não está mais disponível");
            case NAO_ATINGIDA -> throw new BusinessException(HttpStatus.UNPROCESSABLE_ENTITY,
                    "Você ainda não atingiu a meta desta conquista");
        };
    }

    // ------------------------------------------------------------------ admin

    public List<ConquistaAdminResponse> listarAdmin() {
        return repository.findAll().stream().sorted(ordem()).map(ConquistaAdminResponse::from).toList();
    }

    public ConquistaAdminResponse criar(ConquistaRequest request) {
        Conquista c = new Conquista();
        aplicar(c, request);
        c.setAtiva(request.ativa() == null || request.ativa());
        c.setCreatedAt(new Date());
        return ConquistaAdminResponse.from(repository.save(c));
    }

    public ConquistaAdminResponse atualizar(String id, ConquistaRequest request) {
        Conquista c = encontrar(id);
        aplicar(c, request);
        if (request.ativa() != null) {
            c.setAtiva(request.ativa());
        }
        return ConquistaAdminResponse.from(repository.save(c));
    }

    /** Soft delete: some para quem não reivindicou; o extrato de quem reivindicou fica. */
    public void desativar(String id) {
        Conquista c = encontrar(id);
        c.setAtiva(false);
        repository.save(c);
    }

    // ------------------------------------------------------------------ regras

    /** USUARIO só aparece para os destinatários; DISTANCIA_TOTAL para todos. */
    static boolean visivelPara(Conquista c, String emailNormalizado) {
        if (c.getCriterio() == CriterioConquista.USUARIO) {
            return c.getEmails() != null && c.getEmails().stream()
                    .map(ConquistaService::normalizar)
                    .anyMatch(e -> !e.isEmpty() && e.equals(emailNormalizado));
        }
        return true;
    }

    static boolean atingida(Conquista c, String emailNormalizado, double distanciaMetros) {
        if (c.getCriterio() == null) {
            return false;
        }
        return switch (c.getCriterio()) {
            case USUARIO -> visivelPara(c, emailNormalizado);
            case DISTANCIA_TOTAL -> c.getMetaKm() != null && distanciaMetros / 1000.0 >= c.getMetaKm();
        };
    }

    static String normalizar(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private ConquistaResponse resposta(Conquista c, String email, double distanciaMetros, boolean reivindicada) {
        Double progressoKm = c.getCriterio() == CriterioConquista.DISTANCIA_TOTAL
                ? Math.round(distanciaMetros / 100.0) / 10.0
                : null;
        return new ConquistaResponse(c.getId(), c.getTitulo(), c.getDescricao(), c.getPontos(),
                c.getCriterio(), c.getMetaKm(), progressoKm, reivindicada,
                !reivindicada && atingida(c, email, distanciaMetros));
    }

    private void aplicar(Conquista c, ConquistaRequest r) {
        if (r.pontos() == null || r.pontos() <= 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Pontos devem ser maiores que zero");
        }
        if (r.criterio() == CriterioConquista.DISTANCIA_TOTAL && (r.metaKm() == null || r.metaKm() <= 0)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Informe a meta em km (maior que zero)");
        }
        List<String> emails = r.emails() == null ? List.of() : r.emails().stream()
                .filter(Objects::nonNull).map(ConquistaService::normalizar)
                .filter(e -> !e.isEmpty()).distinct().toList();
        if (r.criterio() == CriterioConquista.USUARIO && emails.isEmpty()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "Informe pelo menos um e-mail");
        }
        c.setTitulo(r.titulo().trim());
        c.setDescricao(r.descricao() == null || r.descricao().isBlank() ? null : r.descricao().trim());
        c.setPontos(r.pontos());
        c.setCriterio(r.criterio());
        c.setMetaKm(r.criterio() == CriterioConquista.DISTANCIA_TOTAL ? r.metaKm() : null);
        c.setEmails(r.criterio() == CriterioConquista.USUARIO ? emails : List.of());
    }

    private Conquista encontrar(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Conquista não encontrada"));
    }

    /** Presentes primeiro; depois metas de distância da menor para a maior. */
    private static Comparator<Conquista> ordem() {
        return Comparator
                .comparing((Conquista c) -> c.getCriterio() == CriterioConquista.USUARIO ? 0 : 1)
                .thenComparing(c -> c.getMetaKm() == null ? 0.0 : c.getMetaKm())
                .thenComparing(c -> c.getTitulo() == null ? "" : c.getTitulo());
    }
}
