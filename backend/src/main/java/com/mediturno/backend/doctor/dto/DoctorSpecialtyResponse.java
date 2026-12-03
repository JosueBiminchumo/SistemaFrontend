package com.mediturno.backend.doctor.dto;

import com.mediturno.backend.specialty.domain.Specialty;

public record DoctorSpecialtyResponse(Long id, String name, boolean active) {

    public static DoctorSpecialtyResponse from(Specialty specialty) {
        return new DoctorSpecialtyResponse(specialty.getId(), specialty.getName(), specialty.isActive());
    }
}
