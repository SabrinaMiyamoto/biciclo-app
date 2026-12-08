package com.biciclo.domain.recompensa;

import com.biciclo.domain.recompensa.dto.RecompensaResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Tag(name = "Admin - Recompensas")
@RequestMapping("/api/v1/admin/recompensas")
@PreAuthorize("hasRole('ADMIN')")
public class RecompensaAdminController {

    private final RecompensaService service;

    public RecompensaAdminController(RecompensaService service) {
        this.service = service;
    }

    @Operation(summary = "Lista todas as recompensas (ADMIN)",
            description = "De todos os parceiros, inclusive inativas. Ordenadas pelo título.")
    @GetMapping
    public List<RecompensaResponse> listar(
            @Parameter(description = "true = só ativas, false = só inativas, vazio = todas")
            @RequestParam(required = false) Boolean ativa) {
        return service.listarTodas(ativa);
    }
}
