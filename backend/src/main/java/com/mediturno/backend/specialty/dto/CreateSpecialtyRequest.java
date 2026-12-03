package com.mediturno.backend.specialty.dto;

import java.util.List;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record CreateSpecialtyRequest(
        @NotBlank @Size(max = 100) String name,
        @Size(max = 255) String description,
        @NotEmpty List<@NotNull @Positive Long> doctorIds) {
}
