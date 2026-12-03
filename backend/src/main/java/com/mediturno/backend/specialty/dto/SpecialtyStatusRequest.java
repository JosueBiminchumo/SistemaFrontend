package com.mediturno.backend.specialty.dto;

import jakarta.validation.constraints.NotNull;

public record SpecialtyStatusRequest(@NotNull Boolean active) {
}
