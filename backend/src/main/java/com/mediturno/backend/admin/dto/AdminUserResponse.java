package com.mediturno.backend.admin.dto;

import java.time.Instant;

import com.mediturno.backend.user.domain.User;
import com.mediturno.backend.user.domain.UserRole;

public record AdminUserResponse(
        Long id,
        String firstName,
        String lastName,
        String email,
        UserRole role,
        boolean active,
        Instant createdAt) {

    public static AdminUserResponse from(User user) {
        return new AdminUserResponse(
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getEmail(),
                user.getRole(),
                user.isActive(),
                user.getCreatedAt());
    }
}
