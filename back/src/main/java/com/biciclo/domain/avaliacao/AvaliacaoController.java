package com.biciclo.domain.avaliacao;

import com.biciclo.common.enums.TipoAlvoAvaliacao;
import com.biciclo.domain.avaliacao.dto.AvaliacaoRequest;
import com.biciclo.domain.avaliacao.dto.AvaliacaoResponse;
import com.biciclo.domain.avaliacao.dto.AvaliacoesResumoResponse;
import com.biciclo.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Tag(name = "Avaliações")
@RequestMapping("/api/v1/avaliacoes")
public class AvaliacaoController {

    private final AvaliacaoService service;

    public AvaliacaoController(AvaliacaoService service) {
        this.service = service;
    }

    @Operation(summary = "Avaliações de um ponto ou de uma oficina, com a média (público)",
            description = "Traz a média, o total e as 50 avaliações mais recentes.")
    @ApiResponse(responseCode = "200", description = "OK")
    @SecurityRequirements
    @GetMapping
    public AvaliacoesResumoResponse listar(
            @Parameter(description = "POI ou OFICINA", example = "POI") @RequestParam TipoAlvoAvaliacao alvoTipo,
            @Parameter(description = "Id do POI ou placeId da oficina no Google") @RequestParam String alvoId) {
        return service.listar(alvoTipo, alvoId);
    }

    @Operation(summary = "Avaliações feitas pelo ciclista logado (CYCLIST)")
    @GetMapping("/minhas")
    @PreAuthorize("hasRole('CYCLIST')")
    public List<AvaliacaoResponse> minhas(@AuthenticationPrincipal UserPrincipal principal) {
        return service.minhas(principal.id());
    }

    @Operation(summary = "Avalia um ponto ou uma oficina (CYCLIST)",
            description = "Cada ciclista tem uma avaliação por alvo: enviar de novo substitui a nota e o comentário anteriores.")
    @ApiResponse(responseCode = "200", description = "Avaliação criada ou atualizada")
    @ApiResponse(responseCode = "404", description = "Ponto de interesse ou usuário não encontrado")
    @ApiResponse(responseCode = "422", description = "Ponto de interesse desativado")
    @PutMapping
    @PreAuthorize("hasRole('CYCLIST')")
    public AvaliacaoResponse avaliar(@AuthenticationPrincipal UserPrincipal principal,
                                     @Valid @RequestBody AvaliacaoRequest request) {
        return service.avaliar(principal.id(), request);
    }

    @Operation(summary = "Apaga uma avaliação (autor ou ADMIN)")
    @ApiResponse(responseCode = "204", description = "Avaliação apagada")
    @ApiResponse(responseCode = "404", description = "Avaliação não encontrada")
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable String id, @AuthenticationPrincipal UserPrincipal principal) {
        service.excluir(id, principal);
    }
}
