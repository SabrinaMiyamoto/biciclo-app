package com.biciclo.domain.pontointeresse;

import com.biciclo.domain.pontointeresse.dto.PoiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Tag(name = "Pontos de interesse")
@RequestMapping("/api/v1/pois")
public class PontoInteresseController {

    private final PontoInteresseService service;

    public PontoInteresseController(PontoInteresseService service) {
        this.service = service;
    }

    @Operation(summary = "Busca pontos de interesse próximos (público)",
            description = "Bicicletários, oficinas, pontos de apoio e terminais ativos dentro do raio, ordenados por distância.")
    @ApiResponse(responseCode = "200", description = "Lista de POIs")
    @SecurityRequirements
    @GetMapping
    public List<PoiResponse> listar(@Parameter(description = "Latitude do centro da busca", example = "-27.5954") @RequestParam double latitude,
                                    @Parameter(description = "Longitude do centro da busca", example = "-48.548") @RequestParam double longitude,
                                    @Parameter(description = "Raio em metros, de 1 a 5000") @RequestParam(defaultValue = "1000") double raio) {
        return service.buscarProximos(latitude, longitude, raio);
    }
}
