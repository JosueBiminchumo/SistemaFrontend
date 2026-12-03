package com.mediturno.backend.doctor.dto;

import com.mediturno.backend.user.domain.User;
import com.mediturno.backend.user.domain.UserRole;

public record AvailableDoctorUserResponse(
        Long id,
        String firstName,
        String lastName,
        String email,
        UserRole role) {

    public static AvailableDoctorUserResponse from(User user) {
        return new AvailableDoctorUserResponse(
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getEmail(),
                user.getRole());
    }
}
