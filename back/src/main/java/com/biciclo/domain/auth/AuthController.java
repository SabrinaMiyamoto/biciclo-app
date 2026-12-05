package com.biciclo.domain.auth;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.biciclo.domain.auth.dto.FirebaseLoginRequest;
import com.biciclo.domain.auth.dto.LoginResponse;
import com.biciclo.domain.auth.dto.RegisterRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Tag(name = "Autenticação")
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @Operation(summary = "Cadastra o perfil (ciclista ou parceiro) e devolve o JWT",
            description = "Primeiro acesso: o cliente cria a conta no Firebase Auth e envia o idToken com os dados do perfil. Parceiro exige nome do estabelecimento e CNPJ.")
    @ApiResponse(responseCode = "201", description = "Perfil criado; resposta traz o JWT da API")
    @ApiResponse(responseCode = "401", description = "idToken do Firebase inválido ou expirado")
    @ApiResponse(responseCode = "403", description = "Perfil não permitido no autocadastro (só CYCLIST ou PARTNER)")
    @ApiResponse(responseCode = "409", description = "Usuário, e-mail ou CNPJ já cadastrado")
    @SecurityRequirements
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public LoginResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @Operation(summary = "Entra com o idToken do Firebase e devolve o JWT da API",
            description = "Login com Google ou e-mail/senha. Se o usuário ainda não tem perfil, cria um perfil de ciclista. E-mails em ADMIN_EMAILS viram ADMIN.")
    @ApiResponse(responseCode = "200", description = "Login feito; resposta traz o JWT da API")
    @ApiResponse(responseCode = "401", description = "idToken do Firebase inválido, expirado ou sem e-mail")
    @ApiResponse(responseCode = "409", description = "E-mail já vinculado a outra conta (entre com o método original)")
    @SecurityRequirements
    @PostMapping("/firebase")
    public LoginResponse loginComFirebase(@Valid @RequestBody FirebaseLoginRequest request) {
        return authService.loginComFirebase(request.idToken());
    }
}
