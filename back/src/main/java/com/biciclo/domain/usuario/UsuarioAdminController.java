package com.biciclo.domain.usuario;

import com.biciclo.common.enums.Role;
import com.biciclo.domain.usuario.dto.AlterarRoleRequest;
import com.biciclo.domain.usuario.dto.UsuarioResponse;
import com.biciclo.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Tag(name = "Admin - Usuários")
@RequestMapping("/api/v1/admin/usuarios")
@PreAuthorize("hasRole('ADMIN')")
public class UsuarioAdminController {

    private final UsuarioAdminService service;

    public UsuarioAdminController(UsuarioAdminService service) {
        this.service = service;
    }

    @Operation(summary = "Lista usuários (ADMIN)",
            description = "Filtro opcional por perfil.")
    @GetMapping
    public List<UsuarioResponse> listar(@Parameter(description = "Filtra por perfil; vazio traz todos") @RequestParam(required = false) Role role) {
        return service.listar(role);
    }

    @Operation(summary = "Altera o perfil de um usuário entre CYCLIST e ADMIN (ADMIN)",
            description = "Parceiros não podem ser alterados, e o admin não pode tirar o próprio acesso.")
    @ApiResponse(responseCode = "200", description = "OK")
    @ApiResponse(responseCode = "404", description = "Usuário não encontrado")
    @ApiResponse(responseCode = "422", description = "Alteração não permitida pela regra de negócio")
    @PatchMapping("/{id}/role")
    public UsuarioResponse alterarRole(@PathVariable String id,
                                       @AuthenticationPrincipal UserPrincipal principal,
                                       @Valid @RequestBody AlterarRoleRequest request) {
        return service.alterarRole(id, request.getRole(), principal.id());
    }
}
