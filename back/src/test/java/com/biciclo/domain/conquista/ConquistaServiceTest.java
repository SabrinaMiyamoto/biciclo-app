package com.biciclo.domain.conquista;

import com.biciclo.common.enums.CriterioConquista;
import com.biciclo.common.enums.Role;
import com.biciclo.common.exception.BusinessException;
import com.biciclo.common.exception.ResourceNotFoundException;
import com.biciclo.domain.conquista.dto.ConquistaRequest;
import com.biciclo.domain.conquista.dto.ConquistaResponse;
import com.biciclo.domain.trajeto.TrajetoRepository;
import com.biciclo.security.UserPrincipal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyDouble;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ConquistaServiceTest {

    private static final UserPrincipal SASAHH = new UserPrincipal("u1", " Sasahh@Gmail.com ", Role.CYCLIST);
    private static final UserPrincipal OUTRO = new UserPrincipal("u2", "outro@x.com", Role.CYCLIST);

    @Mock
    private ConquistaRepository repository;

    @Mock
    private TrajetoRepository trajetoRepository;

    @InjectMocks
    private ConquistaService service;

    @Test
    void distanciaAtingidaNoLimiteLibera() {
        when(repository.findAtivas()).thenReturn(List.of(distancia("c10", 10)));
        when(repository.idsReivindicadas("u1")).thenReturn(Set.of());
        when(trajetoRepository.somaDistanciaAprovadaMetros("u1")).thenReturn(10_000.0);

        ConquistaResponse r = service.listar(SASAHH).get(0);

        assertTrue(r.podeReivindicar());
        assertEquals(10.0, r.progressoKm());
    }

    @Test
    void distanciaAbaixoNaoLibera() {
        when(repository.findAtivas()).thenReturn(List.of(distancia("c10", 10)));
        when(repository.idsReivindicadas("u1")).thenReturn(Set.of());
        when(trajetoRepository.somaDistanciaAprovadaMetros("u1")).thenReturn(9_999.0);

        assertFalse(service.listar(SASAHH).get(0).podeReivindicar());
    }

    @Test
    void usuarioSoApareceParaDestinatario() {
        when(repository.findAtivas()).thenReturn(List.of(paraEmail("cu", "sasahh@gmail.com")));
        lenient().when(repository.idsReivindicadas(anyString())).thenReturn(Set.of());
        lenient().when(trajetoRepository.somaDistanciaAprovadaMetros(anyString())).thenReturn(0.0);

        List<ConquistaResponse> daSasahh = service.listar(SASAHH);
        List<ConquistaResponse> doOutro = service.listar(OUTRO);

        assertEquals(1, daSasahh.size());
        assertTrue(daSasahh.get(0).podeReivindicar());
        assertTrue(doOutro.isEmpty());
    }

    @Test
    void reivindicarConquistaDeOutroDa404() {
        when(repository.findById("cu")).thenReturn(Optional.of(paraEmail("cu", "sasahh@gmail.com")));

        assertThrows(ResourceNotFoundException.class, () -> service.reivindicar("cu", OUTRO));
        verify(repository, never()).reivindicar(anyString(), anyString(), anyString(), anyDouble());
    }

    @Test
    void reivindicadaApareceMarcada() {
        when(repository.findAtivas()).thenReturn(List.of(distancia("c10", 10)));
        when(repository.idsReivindicadas("u1")).thenReturn(Set.of("c10"));
        when(trajetoRepository.somaDistanciaAprovadaMetros("u1")).thenReturn(50_000.0);

        ConquistaResponse r = service.listar(SASAHH).get(0);

        assertTrue(r.reivindicada());
        assertFalse(r.podeReivindicar());
    }

    @Test
    void reivindicaComSucesso() {
        Conquista c = paraEmail("cu", "sasahh@gmail.com");
        when(repository.findById("cu")).thenReturn(Optional.of(c));
        when(trajetoRepository.somaDistanciaAprovadaMetros("u1")).thenReturn(0.0);
        when(repository.reivindicar("cu", "u1", "sasahh@gmail.com", 0.0))
                .thenReturn(ResultadoReivindicacao.OK);

        ConquistaResponse r = service.reivindicar("cu", SASAHH);

        assertTrue(r.reivindicada());
        assertEquals(100, r.pontos());
    }

    @Test
    void jaReivindicadaDa409() {
        assertStatusAoReivindicar(ResultadoReivindicacao.JA_REIVINDICADA, HttpStatus.CONFLICT);
    }

    @Test
    void metaNaoAtingidaDa422() {
        assertStatusAoReivindicar(ResultadoReivindicacao.NAO_ATINGIDA, HttpStatus.UNPROCESSABLE_ENTITY);
    }

    @Test
    void criarNormalizaEmails() {
        when(repository.save(any(Conquista.class))).thenAnswer(i -> i.getArgument(0));
        ConquistaRequest req = new ConquistaRequest("Presente", "desc", 100, CriterioConquista.USUARIO,
                null, List.of(" A@B.com ", ""), null);

        service.criar(req);

        ArgumentCaptor<Conquista> captor = ArgumentCaptor.forClass(Conquista.class);
        verify(repository).save(captor.capture());
        assertEquals(List.of("a@b.com"), captor.getValue().getEmails());
        assertTrue(captor.getValue().getAtiva());
    }

    @Test
    void criarDistanciaSemMetaDa400() {
        ConquistaRequest req = new ConquistaRequest("10 km", null, 50, CriterioConquista.DISTANCIA_TOTAL,
                null, null, null);
        BusinessException ex = assertThrows(BusinessException.class, () -> service.criar(req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }

    @Test
    void criarSemPontosDa400() {
        ConquistaRequest req = new ConquistaRequest("10 km", null, 0, CriterioConquista.DISTANCIA_TOTAL,
                10.0, null, null);
        BusinessException ex = assertThrows(BusinessException.class, () -> service.criar(req));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }

    private void assertStatusAoReivindicar(ResultadoReivindicacao resultado, HttpStatus esperado) {
        when(repository.findById("c10")).thenReturn(Optional.of(distancia("c10", 10)));
        when(trajetoRepository.somaDistanciaAprovadaMetros("u1")).thenReturn(1_000.0);
        when(repository.reivindicar("c10", "u1", "sasahh@gmail.com", 1_000.0)).thenReturn(resultado);

        BusinessException ex = assertThrows(BusinessException.class, () -> service.reivindicar("c10", SASAHH));
        assertEquals(esperado, ex.getStatus());
    }

    private static Conquista distancia(String id, double km) {
        Conquista c = new Conquista();
        c.setId(id);
        c.setTitulo(km + " km");
        c.setPontos(50);
        c.setCriterio(CriterioConquista.DISTANCIA_TOTAL);
        c.setMetaKm(km);
        c.setAtiva(true);
        return c;
    }

    private static Conquista paraEmail(String id, String email) {
        Conquista c = new Conquista();
        c.setId(id);
        c.setTitulo("Primeiro usuário");
        c.setPontos(100);
        c.setCriterio(CriterioConquista.USUARIO);
        c.setEmails(List.of(email));
        c.setAtiva(true);
        return c;
    }
}
