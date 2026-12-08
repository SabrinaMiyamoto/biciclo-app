package com.biciclo.domain.conquista;

import com.biciclo.domain.conquista.dto.ConquistaAdminResponse;
import com.biciclo.domain.conquista.dto.ConquistaRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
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
@Tag(name = "Admin - Conquistas")
@RequestMapping("/api/v1/admin/conquistas")
@PreAuthorize("hasRole('ADMIN')")
public class ConquistaAdminController {

    private final ConquistaService service;

    public ConquistaAdminController(ConquistaService service) {
        this.service = service;
    }

    @Operation(summary = "Lista todas as conquistas, inclusive inativas (ADMIN)")
    @ApiResponse(responseCode = "200", description = "OK")
    @GetMapping
    public List<ConquistaAdminResponse> listar() {
        return service.listarAdmin();
    }

    @Operation(summary = "Cadastra uma conquista (ADMIN)")
    @ApiResponse(responseCode = "201", description = "Criada")
    @ApiResponse(responseCode = "400", description = "Dados inválidos")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ConquistaAdminResponse criar(@Valid @RequestBody ConquistaRequest request) {
        return service.criar(request);
    }

    @Operation(summary = "Edita uma conquista (ADMIN)")
    @ApiResponse(responseCode = "200", description = "OK")
    @ApiResponse(responseCode = "404", description = "Conquista não encontrada")
    @PutMapping("/{id}")
    public ConquistaAdminResponse atualizar(@PathVariable String id, @Valid @RequestBody ConquistaRequest request) {
        return service.atualizar(id, request);
    }

    @Operation(summary = "Desativa uma conquista (ADMIN)",
            description = "Some para quem ainda não reivindicou; o extrato de quem reivindicou é mantido.")
    @ApiResponse(responseCode = "204", description = "Desativada")
    @ApiResponse(responseCode = "404", description = "Conquista não encontrada")
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desativar(@PathVariable String id) {
        service.desativar(id);
    }
}
