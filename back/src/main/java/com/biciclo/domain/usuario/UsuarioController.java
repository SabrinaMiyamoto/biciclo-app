package com.biciclo.domain.usuario;

import com.biciclo.domain.extrato.dto.ExtratoResponse;
import com.biciclo.domain.usuario.dto.UsuarioResponse;
import com.biciclo.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Tag(name = "Usuários")
@RequestMapping("/api/v1/usuarios")
public class UsuarioController {

    private final UsuarioService service;

    public UsuarioController(UsuarioService service) {
        this.service = service;
    }

    @Operation(summary = "Perfil do usuário logado",
            description = "Inclui o saldo de pontos.")
    @ApiResponse(responseCode = "200", description = "OK")
    @ApiResponse(responseCode = "404", description = "Usuário não encontrado")
    @GetMapping("/me")
    public UsuarioResponse me(@AuthenticationPrincipal UserPrincipal principal) {
        return service.me(principal.id());
    }

    @Operation(summary = "Extrato de pontos do usuário logado",
            description = "Créditos de trajetos e débitos de resgates, do mais recente ao mais antigo.")
    @GetMapping("/me/extrato")
    public List<ExtratoResponse> extrato(@AuthenticationPrincipal UserPrincipal principal) {
        return service.extrato(principal.id());
    }
}
