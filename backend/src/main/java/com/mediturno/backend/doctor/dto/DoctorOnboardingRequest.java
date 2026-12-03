package com.mediturno.backend.doctor.dto;

import java.util.List;

import com.mediturno.backend.auth.validation.BcryptCompatiblePassword;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record DoctorOnboardingRequest(
        @NotBlank @Size(max = 80) String firstName,
        @NotBlank @Size(max = 100) String lastName,
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(min = 8, max = 72) @BcryptCompatiblePassword String password,
        @NotEmpty List<@NotNull @Positive Long> specialtyIds,
        @NotBlank @Size(max = 50) String licenseNumber,
        @Size(max = 2000) String biography) {
}
