package com.mediturno.backend.doctor.dto;

import java.util.List;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record DoctorRequest(
        @NotNull Long userId,
        @Positive Long specialtyId,
        List<@NotNull @Positive Long> specialtyIds,
        @NotBlank @Size(max = 50) String licenseNumber,
        @Size(max = 2000) String biography) {

    @AssertTrue(message = "Selecciona al menos una especialidad.")
    public boolean hasSpecialtySelection() {
        if (specialtyIds == null) {
            return specialtyId != null;
        }
        return specialtyId == null && !specialtyIds.isEmpty();
    }

    public List<Long> selectedSpecialtyIds() {
        return specialtyIds == null ? List.of(specialtyId) : specialtyIds;
    }
}
