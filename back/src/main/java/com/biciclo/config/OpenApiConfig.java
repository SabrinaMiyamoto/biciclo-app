package com.biciclo.config;

import com.biciclo.common.exception.ApiError;
import io.swagger.v3.core.converter.ModelConverters;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.responses.ApiResponses;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.tags.Tag;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

/**
 * Documentação OpenAPI (Swagger) da API.
 *
 * - Swagger UI: http://localhost:8080/swagger-ui.html
 * - JSON da especificação: http://localhost:8080/v3/api-docs
 *
 * Todas as rotas exigem o JWT da API ("Authorize" no Swagger UI), exceto as
 * marcadas com {@code @SecurityRequirements()} vazio, que são públicas.
 */
@Configuration
public class OpenApiConfig {

    public static final String BEARER = "bearerAuth";

    private static final String ERRO_REF = "#/components/schemas/ApiError";

    @Bean
    public OpenAPI bicicloOpenApi() {
        Components components = new Components()
                .addSecuritySchemes(BEARER, new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP)
                        .scheme("bearer")
                        .bearerFormat("JWT")
                        .description("""
                                JWT devolvido por `POST /api/v1/auth/firebase` ou `/api/v1/auth/register` \
                                (campo `token`). Cole só o token, sem a palavra Bearer."""));

        return new OpenAPI()
                .info(new Info()
                        .title("Biciclo API")
                        .version("v1")
                        .description("""
                                API REST do Biciclo, app de mobilidade por bicicleta em Florianópolis.

                                **Como testar rotas protegidas:** entre no app (Firebase Auth), chame \
                                `POST /api/v1/auth/firebase` com o `idToken`, copie o `token` da resposta \
                                e clique em **Authorize**.

                                Perfis: `CYCLIST` (ciclista), `PARTNER` (parceiro) e `ADMIN`. \
                                Erros seguem sempre o formato `ApiError`."""))
                .components(components)
                .addSecurityItem(new SecurityRequirement().addList(BEARER))
                .tags(List.of(
                        new Tag().name("Autenticação").description("Login e cadastro via Firebase Auth"),
                        new Tag().name("Usuários").description("Perfil e extrato de pontos"),
                        new Tag().name("Pontos de interesse").description("Bicicletários, oficinas e pontos de apoio (OSM)"),
                        new Tag().name("Oficinas").description("Oficinas próximas ao vivo no Google Places"),
                        new Tag().name("Trajetos").description("Registro de pedaladas e pontos"),
                        new Tag().name("Recompensas").description("Catálogo, gestão pelo parceiro e resgate"),
                        new Tag().name("Cupons").description("Cupons do ciclista e validação pelo parceiro"),
                        new Tag().name("Avaliações").description("Notas e comentários de pontos e oficinas"),
                        new Tag().name("Alertas de infraestrutura").description("Problemas na via relatados por ciclistas"),
                        new Tag().name("Admin - Alertas").description("Moderação de alertas"),
                        new Tag().name("Admin - Pontos de interesse").description("Cadastro e importação do OpenStreetMap"),
                        new Tag().name("Admin - Usuários").description("Gestão de perfis"),
                        new Tag().name("Admin - Recompensas").description("Todas as recompensas, de todos os parceiros")));
    }

    /**
     * Acrescenta as respostas de erro comuns (no formato ApiError) a todas as operações:
     * 400 e 500 sempre; 401 e 403 só nas rotas que exigem login.
     */
    @Bean
    public OpenApiCustomizer respostasDeErroPadrao() {
        return openApi -> {
            ModelConverters.getInstance().read(ApiError.class).forEach(openApi.getComponents()::addSchemas);
            List<SecurityRequirement> global = openApi.getSecurity();
            openApi.getPaths().values().forEach(path -> path.readOperations().forEach(op -> {
                List<SecurityRequirement> seguranca = op.getSecurity() != null ? op.getSecurity() : global;
                boolean protegida = seguranca != null && !seguranca.isEmpty();
                ApiResponses respostas = op.getResponses();
                adicionar(respostas, "400", "Dados inválidos (validação, parâmetro ausente ou JSON malformado)");
                if (protegida) {
                    adicionar(respostas, "401", "Sem token ou token inválido/expirado");
                    adicionar(respostas, "403", "O perfil do usuário não tem permissão para esta rota");
                }
                adicionar(respostas, "500", "Erro interno do servidor");
                // Erros declarados nos controllers sem corpo também usam o ApiError.
                respostas.forEach((codigo, resposta) -> {
                    if (!codigo.startsWith("2") && resposta.getContent() == null) {
                        resposta.setContent(erro(resposta.getDescription()).getContent());
                    }
                });
            }));
        };
    }

    private static void adicionar(ApiResponses respostas, String codigo, String descricao) {
        if (respostas.containsKey(codigo)) {
            return;
        }
        respostas.addApiResponse(codigo, erro(descricao));
    }

    private static ApiResponse erro(String descricao) {
        return new ApiResponse()
                .description(descricao)
                .content(new Content().addMediaType("application/json",
                        new MediaType().schema(new Schema<>().$ref(ERRO_REF))));
    }
}
