package com.biciclo.domain.oficina;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.biciclo.domain.oficina.dto.OficinaResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Exige login (qualquer perfil): cada chamada consome cota paga do Google.
 */
@RestController
@Tag(name = "Oficinas")
@RequestMapping("/api/v1/oficinas")
public class OficinaController {

    private final OficinaService service;

    public OficinaController(OficinaService service) {
        this.service = service;
    }

    @Operation(summary = "Oficinas de bicicleta próximas, ao vivo no Google Places",
            description = "Exige login (qualquer perfil) porque cada chamada consome cota do Google. Os resultados não são gravados; o front deve mostrar a atribuição do Google Maps.")
    @ApiResponse(responseCode = "200", description = "OK")
    @ApiResponse(responseCode = "503", description = "Chave do Google Places não configurada ou Google indisponível")
    @GetMapping
    public List<OficinaResponse> listar(@Parameter(description = "Latitude do centro da busca", example = "-27.5954") @RequestParam double latitude,
                                        @Parameter(description = "Longitude do centro da busca", example = "-48.548") @RequestParam double longitude,
                                        @Parameter(description = "Raio em metros, de 1 a 5000") @RequestParam(defaultValue = "2000") double raio) {
        return service.buscarProximas(latitude, longitude, raio);
    }
}
