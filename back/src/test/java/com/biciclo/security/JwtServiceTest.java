package com.biciclo.security;

import com.biciclo.common.enums.Role;
import com.biciclo.config.JwtProperties;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JwtServiceTest {

    private static final String SECRET =
            "chave-de-teste-bem-longa-com-mais-de-32-bytes-para-hs256";

    private final JwtService jwtService =
            new JwtService(new JwtProperties(SECRET, 60));

    @Test
    void geraTokenValidoComClaims() {
        String token = jwtService.generateToken("1", "ana@biciclo.com", Role.CYCLIST);

        assertTrue(jwtService.isValid(token));

        Claims claims = jwtService.parse(token);
        assertEquals("1", claims.getSubject());
        assertEquals("ana@biciclo.com", claims.get("email"));
        assertEquals("CYCLIST", claims.get("role"));
    }

    @Test
    void tokenComDatasFixasEhSempreOMesmoEValido() {
        java.time.Instant emitido = java.time.Instant.parse("2026-01-01T00:00:00Z");
        java.time.Instant expira = java.time.Instant.parse("2099-12-31T23:59:59Z");

        String a = jwtService.generateToken("1", "ana@biciclo.com", Role.ADMIN, emitido, expira);
        String b = jwtService.generateToken("1", "ana@biciclo.com", Role.ADMIN, emitido, expira);

        assertEquals(a, b);
        assertTrue(jwtService.isValid(a));
        assertEquals("ADMIN", jwtService.parse(a).get("role"));
    }

    @Test
    void recusaSubirSemChaveOuComChaveCurta() {
        assertThrows(IllegalStateException.class,
                () -> new JwtService(new JwtProperties(null, 60)));
        assertThrows(IllegalStateException.class,
                () -> new JwtService(new JwtProperties("", 60)));
        assertThrows(IllegalStateException.class,
                () -> new JwtService(new JwtProperties("curta-demais", 60)));
    }
}
