package com.mediturno.backend.auth.controller;

import com.mediturno.backend.auth.dto.AuthResponse;
import com.mediturno.backend.auth.dto.LoginRequest;
import com.mediturno.backend.auth.dto.RegisterRequest;
import com.mediturno.backend.auth.dto.UserSummary;
import com.mediturno.backend.auth.service.AuthService;
import com.mediturno.backend.user.domain.User;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Autenticación", description = "Registro, inicio de sesión e identidad autenticada.")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/refresh")
    @SecurityRequirement(name = "bearerAuth")
    public AuthResponse refresh(@AuthenticationPrincipal User user) {
        return authService.refresh(user);
    }

    @GetMapping("/me")
    @SecurityRequirement(name = "bearerAuth")
    public UserSummary currentUser(@AuthenticationPrincipal User user) {
        return UserSummary.from(user);
    }
}
