package com.biciclo.domain.pontointeresse;

import com.biciclo.common.enums.TipoPoi;
import com.biciclo.domain.pontointeresse.dto.PoiRequest;
import com.biciclo.domain.pontointeresse.dto.PoiResponse;
import com.biciclo.domain.pontointeresse.osm.ImportacaoOsmResponse;
import com.biciclo.domain.pontointeresse.osm.ImportacaoOsmService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Cadastro de pontos de interesse e importação do OpenStreetMap (ADMIN).
 */
@RestController
@Tag(name = "Admin - Pontos de interesse")
@RequestMapping("/api/v1/admin/pois")
@PreAuthorize("hasRole('ADMIN')")
public class PoiAdminController {

    private final PontoInteresseService service;
    private final ImportacaoOsmService importacaoOsmService;

    public PoiAdminController(PontoInteresseService service, ImportacaoOsmService importacaoOsmService) {
        this.service = service;
        this.importacaoOsmService = importacaoOsmService;
    }

    @Operation(summary = "Lista todos os POIs, inclusive desativados (ADMIN)",
            description = "Sem raio: serve para o painel admin achar e reativar POIs. Filtros opcionais e combináveis; ordenado pela descrição.")
    @GetMapping
    public List<PoiResponse> listar(
            @Parameter(description = "true só ativos, false só desativados, vazio todos") @RequestParam(required = false) Boolean ativo,
            @Parameter(description = "Filtra por tipo") @RequestParam(required = false) TipoPoi tipo,
            @Parameter(description = "MANUAL ou OSM", example = "OSM") @RequestParam(required = false) String origem,
            @Parameter(description = "Trecho da descrição") @RequestParam(required = false) String busca) {
        return service.listarAdmin(ativo, tipo, origem, busca);
    }

    @Operation(summary = "Detalhe de um POI, inclusive inativo (ADMIN)")
    @ApiResponse(responseCode = "200", description = "OK")
    @ApiResponse(responseCode = "404", description = "Ponto de interesse não encontrado")
    @GetMapping("/{id}")
    public PoiResponse buscar(@PathVariable String id) {
        return service.buscar(id);
    }

    @Operation(summary = "Cadastra um POI (ADMIN)")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PoiResponse criar(@Valid @RequestBody PoiRequest request) {
        return service.criar(request);
    }

    @Operation(summary = "Edita um POI (ADMIN)",
            description = "Aceita ativo=true para reativar um POI desativado.")
    @ApiResponse(responseCode = "200", description = "OK")
    @ApiResponse(responseCode = "404", description = "Ponto de interesse não encontrado")
    @PutMapping("/{id}")
    public PoiResponse atualizar(@PathVariable String id, @Valid @RequestBody PoiRequest request) {
        return service.atualizar(id, request);
    }

    /** Soft delete: o POI deixa de aparecer na busca pública. */
    @Operation(summary = "Desativa um POI (ADMIN)",
            description = "Soft delete: o POI deixa de aparecer na busca pública.")
    @ApiResponse(responseCode = "204", description = "POI desativado")
    @ApiResponse(responseCode = "404", description = "Ponto de interesse não encontrado")
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desativar(@PathVariable String id) {
        service.desativar(id);
    }

    @Operation(summary = "Reativa um POI desativado (ADMIN)", description = "O POI volta a aparecer na busca pública.")
    @ApiResponse(responseCode = "200", description = "OK")
    @ApiResponse(responseCode = "404", description = "Ponto de interesse não encontrado")
    @PostMapping("/{id}/reativar")
    public PoiResponse reativar(@PathVariable String id) {
        return service.reativar(id);
    }

    /**
     * Importa bicicletários, oficinas, pontos de apoio e terminais do OSM.
     * Com forcar=true ignora o cache de 24 h e consulta a Overpass agora.
     */
    @Operation(summary = "Importa POIs do OpenStreetMap (ADMIN)",
            description = "Consulta a Overpass API na região configurada (OVERPASS_BBOX). O resultado fica 24 h em cache no Redis; forcar=true ignora o cache.")
    @ApiResponse(responseCode = "200", description = "OK")
    @ApiResponse(responseCode = "503", description = "Overpass API indisponível")
    @PostMapping("/importar-osm")
    public ImportacaoOsmResponse importarOsm(@Parameter(description = "true ignora o cache de 24 h e consulta a Overpass agora") @RequestParam(defaultValue = "false") boolean forcar) {
        return importacaoOsmService.importar(forcar);
    }
}
