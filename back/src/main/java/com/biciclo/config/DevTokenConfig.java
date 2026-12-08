package com.biciclo.config;

import com.biciclo.domain.usuario.Usuario;
import com.biciclo.domain.usuario.UsuarioRepository;
import com.biciclo.security.JwtService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;

import java.time.Instant;
import java.util.Optional;

/**
 * Token fixo para testar a API no Swagger, SÓ em desenvolvimento.
 *
 * Fica desligado a menos que o perfil "dev" esteja ativo E app.dev-token.email
 * esteja definido (no application-local.yml, fora do git). O token é do usuário
 * com esse e-mail (id e perfil reais, lidos do Firestore) e não expira; com a
 * mesma JWT_SECRET ele é sempre o mesmo, então sobrevive a reinícios da API.
 * Se o perfil do usuário mudar (ex.: virar ADMIN), reinicie a API para gerar
 * o token com o perfil novo.
 */
@Configuration
@Profile("dev")
@ConditionalOnExpression("'${app.dev-token.email:}' != ''")
public class DevTokenConfig {

    private static final Logger log = LoggerFactory.getLogger(DevTokenConfig.class);

    /** Datas fixas: garantem que o token não muda entre reinícios. */
    static final Instant EMITIDO_EM = Instant.parse("2026-01-01T00:00:00Z");
    static final Instant EXPIRA_EM = Instant.parse("2099-12-31T23:59:59Z");

    private final UsuarioRepository usuarioRepository;
    private final JwtService jwtService;
    private final String email;

    public DevTokenConfig(UsuarioRepository usuarioRepository,
                          JwtService jwtService,
                          @Value("${app.dev-token.email}") String email) {
        this.usuarioRepository = usuarioRepository;
        this.jwtService = jwtService;
        this.email = email.trim();
    }

    Optional<String> token() {
        return usuarioRepository.findByEmail(email)
                .map(this::gerar);
    }

    private String gerar(Usuario usuario) {
        return jwtService.generateToken(usuario.getId(), usuario.getEmail(), usuario.getRole(),
                EMITIDO_EM, EXPIRA_EM);
    }

    @EventListener(ApplicationReadyEvent.class)
    public void anunciar() {
        try {
            token().ifPresentOrElse(
                    t -> log.warn("TOKEN DE TESTE (dev) para {} — cole no Authorize do Swagger:\n{}", email, t),
                    () -> log.warn("app.dev-token.email={} não encontrado em 'usuarios'. Entre no app com "
                            + "esse e-mail e reinicie a API.", email));
        } catch (RuntimeException e) {
            log.warn("Não foi possível gerar o token de teste: {}", e.getMessage());
        }
    }

    /** Mostra o token no topo do Swagger UI, pronto para copiar. */
    @Bean
    public OpenApiCustomizer tokenDeTesteNoSwagger() {
        return openApi -> {
            String aviso;
            try {
                aviso = token()
                        .map(t -> "**Token de teste (só em dev)** — usuário `" + email + "`. "
                                + "Copie, clique em **Authorize** e cole:\n\n```\n" + t + "\n```")
                        .orElse("**Token de teste:** o e-mail `" + email + "` ainda não tem perfil. "
                                + "Entre no app com ele e reinicie a API.");
            } catch (RuntimeException e) {
                aviso = "**Token de teste:** indisponível (" + e.getMessage() + ").";
            }
            var info = openApi.getInfo();
            info.setDescription(aviso + "\n\n---\n\n" + info.getDescription());
        };
    }
}
