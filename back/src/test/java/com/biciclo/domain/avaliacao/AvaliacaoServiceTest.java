package com.biciclo.domain.avaliacao;

import com.biciclo.common.enums.Role;
import com.biciclo.common.enums.TipoAlvoAvaliacao;
import com.biciclo.common.enums.TipoPoi;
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
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.Date;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AvaliacaoServiceTest {

    @Mock
    private AvaliacaoRepository repository;
    @Mock
    private PontoInteresseRepository poiRepository;
    @Mock
    private UsuarioRepository usuarioRepository;

    @InjectMocks
    private AvaliacaoService service;

    @Test
    void criaAvaliacaoDePoiAtivoComIdPorUsuarioEAlvo() {
        when(poiRepository.findById("p1")).thenReturn(Optional.of(poi(true)));
        when(usuarioRepository.findById("u1")).thenReturn(Optional.of(usuario("Ana")));
        when(repository.findById("POI:p1:u1")).thenReturn(Optional.empty());
        when(repository.save(any(Avaliacao.class))).thenAnswer(inv -> inv.getArgument(0));

        AvaliacaoResponse r = service.avaliar("u1", request(TipoAlvoAvaliacao.POI, "p1", 4, "  Coberto  "));

        assertEquals("POI:p1:u1", r.id());
        assertEquals("Ana", r.nomeUsuario());
        assertEquals(4, r.nota());
        assertEquals("Coberto", r.comentario());
        ArgumentCaptor<Avaliacao> captor = ArgumentCaptor.forClass(Avaliacao.class);
        verify(repository).save(captor.capture());
        assertEquals("POI:p1", captor.getValue().getAlvo());
    }

    @Test
    void avaliarDeNovoSubstituiMasMantemDataDeCriacao() {
        Avaliacao antiga = new Avaliacao();
        antiga.setId("OFICINA:ChIJ1:u1");
        Date criada = new Date(1000);
        antiga.setCreatedAt(criada);
        antiga.setNota(2);
        antiga.setComentario("ruim");
        when(usuarioRepository.findById("u1")).thenReturn(Optional.of(usuario("Ana")));
        when(repository.findById("OFICINA:ChIJ1:u1")).thenReturn(Optional.of(antiga));
        when(repository.save(any(Avaliacao.class))).thenAnswer(inv -> inv.getArgument(0));

        AvaliacaoResponse r = service.avaliar("u1", request(TipoAlvoAvaliacao.OFICINA, "ChIJ1", 5, " "));

        assertEquals(5, r.nota());
        assertNull(r.comentario());
        assertEquals(criada.toInstant(), r.createdAt());
        // Oficina vem do Google: não consulta POIs.
        verifyNoInteractions(poiRepository);
    }

    @Test
    void recusaPoiDesativadoOuInexistente() {
        when(poiRepository.findById("p1")).thenReturn(Optional.of(poi(false)));
        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.avaliar("u1", request(TipoAlvoAvaliacao.POI, "p1", 3, null)));
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, ex.getStatus());

        when(poiRepository.findById("p2")).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class,
                () -> service.avaliar("u1", request(TipoAlvoAvaliacao.POI, "p2", 3, null)));
        verify(repository, never()).save(any());
    }

    @Test
    void recusaAlvoIdComBarra() {
        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.listar(TipoAlvoAvaliacao.POI, "a/b"));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
    }

    @Test
    void listaComMediaEMaisRecentesPrimeiro() {
        when(repository.findByAlvo("POI:p1")).thenReturn(List.of(
                avaliacao("x", 5, 1000), avaliacao("y", 4, 3000), avaliacao("z", 4, 2000)));

        AvaliacoesResumoResponse r = service.listar(TipoAlvoAvaliacao.POI, "p1");

        assertEquals(3, r.total());
        assertEquals(4.3, r.media());
        assertEquals(List.of("y", "z", "x"), r.avaliacoes().stream().map(AvaliacaoResponse::id).toList());
    }

    @Test
    void semAvaliacoesMediaNula() {
        when(repository.findByAlvo("OFICINA:ChIJ1")).thenReturn(List.of());
        AvaliacoesResumoResponse r = service.listar(TipoAlvoAvaliacao.OFICINA, "ChIJ1");
        assertNull(r.media());
        assertEquals(0, r.total());
    }

    @Test
    void autorOuAdminApagamOutrosNao() {
        Avaliacao a = avaliacao("POI:p1:u1", 4, 1000);
        a.setUsuarioId("u1");
        when(repository.findById("POI:p1:u1")).thenReturn(Optional.of(a));

        BusinessException ex = assertThrows(BusinessException.class,
                () -> service.excluir("POI:p1:u1", new UserPrincipal("u2", "b@x.com", Role.CYCLIST)));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        verify(repository, never()).deleteById(any());

        service.excluir("POI:p1:u1", new UserPrincipal("u1", "a@x.com", Role.CYCLIST));
        service.excluir("POI:p1:u1", new UserPrincipal("adm", "adm@x.com", Role.ADMIN));
        verify(repository, org.mockito.Mockito.times(2)).deleteById("POI:p1:u1");
    }

    private static AvaliacaoRequest request(TipoAlvoAvaliacao tipo, String alvoId, int nota, String comentario) {
        AvaliacaoRequest r = new AvaliacaoRequest();
        r.setAlvoTipo(tipo);
        r.setAlvoId(alvoId);
        r.setNota(nota);
        r.setComentario(comentario);
        return r;
    }

    private static PontoInteresse poi(boolean ativo) {
        PontoInteresse p = new PontoInteresse();
        p.setId("p1");
        p.setTipo(TipoPoi.BICICLETARIO);
        p.setAtivo(ativo);
        return p;
    }

    private static Usuario usuario(String nome) {
        Usuario u = new Usuario();
        u.setId("u1");
        u.setNome(nome);
        return u;
    }

    private static Avaliacao avaliacao(String id, int nota, long atualizadaEm) {
        Avaliacao a = new Avaliacao();
        a.setId(id);
        a.setNota(nota);
        a.setUpdatedAt(new Date(atualizadaEm));
        return a;
    }
}
