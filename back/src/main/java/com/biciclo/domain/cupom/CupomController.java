package com.biciclo.domain.cupom;

import com.biciclo.domain.cupom.dto.CupomResponse;
import com.biciclo.domain.cupom.dto.ValidarCupomRequest;
import com.biciclo.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Tag(name = "Cupons")
@RequestMapping("/api/v1/cupons")
public class CupomController {

    private final CupomService service;

    public CupomController(CupomService service) {
        this.service = service;
    }

    @Operation(summary = "Cupons do ciclista logado (CYCLIST)")
    @GetMapping("/meus")
    @PreAuthorize("hasRole('CYCLIST')")
    public List<CupomResponse> meus(@AuthenticationPrincipal UserPrincipal principal) {
        return service.meus(principal.id());
    }

    @Operation(summary = "Valida e consome um cupom no balcão (PARTNER)",
            description = "Só o parceiro dono da recompensa pode validar o cupom.")
    @ApiResponse(responseCode = "200", description = "OK")
    @ApiResponse(responseCode = "404", description = "Cupom não encontrado")
    @ApiResponse(responseCode = "422", description = "Cupom já utilizado ou expirado")
    @PostMapping("/validar")
    @PreAuthorize("hasRole('PARTNER')")
    public CupomResponse validar(@Valid @RequestBody ValidarCupomRequest request,
                                 @AuthenticationPrincipal UserPrincipal principal) {
        return service.validar(request.codigo(), principal.id());
    }
}
