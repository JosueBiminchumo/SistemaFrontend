package com.mediturno.backend.doctor.dto;

import jakarta.validation.constraints.NotNull;

public record DoctorStatusRequest(@NotNull Boolean active) {
}
