package com.biciclo.domain.recompensa;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.biciclo.domain.cupom.dto.CupomResponse;
import com.biciclo.domain.recompensa.dto.RecompensaRequest;
import com.biciclo.domain.recompensa.dto.RecompensaResponse;
import com.biciclo.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Tag(name = "Recompensas")
@RequestMapping("/api/v1/recompensas")
public class RecompensaController {

    private final RecompensaService service;

    public RecompensaController(RecompensaService service) {
        this.service = service;
    }

    /** Catálogo público (filtros de estoque/validade feitos no service). */
    @Operation(summary = "Catálogo de recompensas (público)",
            description = "Só recompensas ativas, com estoque e dentro da validade.")
    @ApiResponse(responseCode = "200", description = "Catálogo")
    @SecurityRequirements
    @GetMapping
    public List<RecompensaResponse> listar() {
        return service.listar();
    }

    /** Recompensas do parceiro autenticado, incluindo inativas/sem estoque. */
    @Operation(summary = "Recompensas do parceiro logado (PARTNER ou ADMIN)",
            description = "Inclui inativas e sem estoque.")
    @GetMapping("/minhas")
    @PreAuthorize("hasAnyRole('PARTNER','ADMIN')")
    public List<RecompensaResponse> minhas(@AuthenticationPrincipal UserPrincipal principal) {
        return service.minhas(principal);
    }

    @Operation(summary = "Detalhe de uma recompensa (logado)")
    @ApiResponse(responseCode = "200", description = "OK")
    @ApiResponse(responseCode = "404", description = "Recompensa não encontrada")
    @GetMapping("/{id}")
    public RecompensaResponse buscar(@PathVariable String id) {
        return service.buscar(id);
    }

    @Operation(summary = "Cria uma recompensa (PARTNER ou ADMIN)")
    @ApiResponse(responseCode = "201", description = "Recompensa criada")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('PARTNER','ADMIN')")
    public RecompensaResponse criar(@AuthenticationPrincipal UserPrincipal principal,
                                    @Valid @RequestBody RecompensaRequest request) {
        return service.criar(principal, request);
    }

    @Operation(summary = "Edita uma recompensa (dono ou ADMIN)",
            description = "Aceita ativa=true para reativar.")
    @ApiResponse(responseCode = "200", description = "OK")
    @ApiResponse(responseCode = "404", description = "Recompensa não encontrada")
    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('PARTNER','ADMIN')")
    public RecompensaResponse atualizar(@PathVariable String id,
                                        @AuthenticationPrincipal UserPrincipal principal,
                                        @Valid @RequestBody RecompensaRequest request) {
        return service.atualizar(id, principal, request);
    }

    /** Soft delete: mantém o documento para preservar cupons já emitidos. */
    @Operation(summary = "Desativa uma recompensa (dono ou ADMIN)",
            description = "Soft delete: cupons já emitidos continuam válidos.")
    @ApiResponse(responseCode = "204", description = "Recompensa desativada")
    @ApiResponse(responseCode = "404", description = "Recompensa não encontrada")
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('PARTNER','ADMIN')")
    public void desativar(@PathVariable String id,
                          @AuthenticationPrincipal UserPrincipal principal) {
        service.desativar(id, principal);
    }

    @Operation(summary = "Resgata uma recompensa e gera um cupom (CYCLIST)",
            description = "Operação atômica: debita o saldo, baixa o estoque, cria o cupom e lança no extrato.")
    @ApiResponse(responseCode = "201", description = "Cupom gerado")
    @ApiResponse(responseCode = "404", description = "Recompensa ou usuário não encontrado")
    @ApiResponse(responseCode = "422", description = "Recompensa inativa, esgotada, expirada ou saldo insuficiente")
    @PostMapping("/{id}/resgatar")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('CYCLIST')")
    public CupomResponse resgatar(@PathVariable String id,
                                  @AuthenticationPrincipal UserPrincipal principal) {
        return service.resgatar(id, principal.id());
    }
}
