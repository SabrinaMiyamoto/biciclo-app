package com.biciclo.config;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.cloud.firestore.Firestore;
import com.google.firebase.FirebaseApp;
import com.google.firebase.auth.FirebaseAuth;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Garante que o Swagger abre sem login e que toda rota dos controllers
 * aparece documentada no /v3/api-docs.
 */
@SpringBootTest
@AutoConfigureMockMvc
class OpenApiDocsTest {

    @MockitoBean
    FirebaseApp firebaseApp;
    @MockitoBean
    Firestore firestore;
    @MockitoBean
    FirebaseAuth firebaseAuth;

    @Autowired
    MockMvc mvc;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    RequestMappingHandlerMapping handlerMapping;

    private final ObjectMapper json = new ObjectMapper();

    @Test
    void swaggerUiEApiDocsSaoPublicos() throws Exception {
        mvc.perform(get("/swagger-ui/index.html")).andExpect(status().isOk());
        mvc.perform(get("/v3/api-docs")).andExpect(status().isOk());
    }

    @Test
    void todaRotaDosControllersEstaDocumentada() throws Exception {
        JsonNode doc = lerDoc();

        Set<String> documentadas = new TreeSet<>();
        doc.get("paths").fields().forEachRemaining(p ->
                p.getValue().fieldNames().forEachRemaining(m -> documentadas.add(m.toUpperCase() + " " + p.getKey())));

        Set<String> doCodigo = new TreeSet<>();
        for (Map.Entry<RequestMappingInfo, HandlerMethod> e : handlerMapping.getHandlerMethods().entrySet()) {
            if (!e.getValue().getBeanType().getPackageName().startsWith("com.biciclo")) {
                continue;
            }
            e.getKey().getPathPatternsCondition().getPatternValues().forEach(path ->
                    e.getKey().getMethodsCondition().getMethods().forEach(m -> doCodigo.add(m.name() + " " + path)));
        }

        assertThat(doCodigo).hasSize(42); // +6 rotas de conquistas, +1 métricas do admin
        assertThat(documentadas).containsAll(doCodigo);

        // Toda operação tem resumo e uma resposta de sucesso; os erros apontam para o ApiError.
        assertThat(doc.at("/components/schemas/ApiError").isMissingNode()).isFalse();
        doc.get("paths").fields().forEachRemaining(p -> p.getValue().fields().forEachRemaining(op -> {
            String nome = op.getKey().toUpperCase() + " " + p.getKey();
            assertThat(op.getValue().path("summary").asText()).as(nome).isNotBlank();
            assertThat(op.getValue().get("responses").fieldNames()).as(nome).toIterable()
                    .anyMatch(codigo -> codigo.startsWith("2"));
        }));
    }

    @Test
    void rotasProtegidasUsamBearerEPublicasNao() throws Exception {
        JsonNode doc = lerDoc();
        assertThat(doc.at("/components/securitySchemes/bearerAuth/scheme").asText()).isEqualTo("bearer");
        assertThat(doc.at("/security/0/bearerAuth").isArray()).isTrue();

        for (String publica : new String[]{"/api/v1/pois", "/api/v1/recompensas", "/api/v1/avaliacoes"}) {
            JsonNode op = doc.at("/paths/" + escapar(publica) + "/get");
            assertThat(op.get("security")).as(publica).isNotNull();
            assertThat(op.get("security").isEmpty()).as(publica).isTrue();
            assertThat(op.at("/responses/401").isMissingNode()).as(publica).isTrue();
        }
        JsonNode login = doc.at("/paths/" + escapar("/api/v1/auth/firebase") + "/post");
        assertThat(login.get("security").isEmpty()).isTrue();

        JsonNode protegida = doc.at("/paths/" + escapar("/api/v1/usuarios/me") + "/get");
        assertThat(protegida.get("security")).isNull();
        assertThat(protegida.at("/responses/401/content/application~1json/schema/$ref").asText())
                .isEqualTo("#/components/schemas/ApiError");
    }

    private JsonNode lerDoc() throws Exception {
        String body = mvc.perform(get("/v3/api-docs")).andReturn().getResponse().getContentAsString();
        return json.readTree(body);
    }

    private static String escapar(String path) {
        return path.replace("~", "~0").replace("/", "~1");
    }

}
