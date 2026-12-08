package com.biciclo.domain.avaliacao.dto;

import com.biciclo.common.enums.TipoAlvoAvaliacao;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class AvaliacaoRequest {

    @NotNull
    @Schema(description = "POI (ponto do Biciclo) ou OFICINA (Google Places)", example = "POI")
    private TipoAlvoAvaliacao alvoTipo;

    @NotBlank
    @Size(max = 300)
    @Schema(description = "Id do POI ou placeId da oficina no Google", example = "abc123")
    private String alvoId;

    @NotNull
    @Min(1)
    @Max(5)
    @Schema(description = "Nota de 1 a 5 estrelas", example = "5")
    private Integer nota;

    @Size(max = 500)
    @Schema(description = "Comentário opcional", example = "Bicicletário coberto e bem iluminado.")
    private String comentario;
}
