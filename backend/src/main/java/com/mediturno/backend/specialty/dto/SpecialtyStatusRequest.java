package com.mediturno.backend.specialty.dto;

import java.util.List;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record SpecialtyStatusRequest(
        @NotNull Boolean active,
        List<@NotNull @Positive Long> doctorIds) {
}
