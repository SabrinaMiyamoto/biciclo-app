package com.biciclo.domain.conquista;

import com.biciclo.domain.conquista.dto.ConquistaResponse;
import com.biciclo.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Tag(name = "Conquistas", description = "Bônus que o ciclista reivindica uma vez e somam pontos")
@RequestMapping("/api/v1/conquistas")
@PreAuthorize("hasRole('CYCLIST')")
public class ConquistaController {

    private final ConquistaService service;

    public ConquistaController(ConquistaService service) {
        this.service = service;
    }

    @Operation(summary = "Lista as conquistas do ciclista logado",
            description = "Ativas e visíveis para ele, com progresso em km, se já reivindicou e se pode reivindicar.")
    @ApiResponse(responseCode = "200", description = "OK")
    @GetMapping
    public List<ConquistaResponse> listar(@AuthenticationPrincipal UserPrincipal principal) {
        return service.listar(principal);
    }

    @Operation(summary = "Reivindica uma conquista (soma os pontos ao saldo)",
            description = "Uma vez por conquista. 409 se já reivindicou; 422 se a meta não foi atingida.")
    @ApiResponse(responseCode = "200", description = "Pontos creditados")
    @ApiResponse(responseCode = "404", description = "Conquista não encontrada")
    @ApiResponse(responseCode = "409", description = "Já reivindicada")
    @ApiResponse(responseCode = "422", description = "Meta não atingida ou conquista inativa")
    @PostMapping("/{id}/reivindicar")
    public ConquistaResponse reivindicar(@PathVariable String id,
                                         @AuthenticationPrincipal UserPrincipal principal) {
        return service.reivindicar(id, principal);
    }
}
