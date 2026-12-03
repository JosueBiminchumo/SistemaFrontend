package com.mediturno.backend.doctor.dto;

import java.util.Comparator;
import java.util.List;

import com.mediturno.backend.doctor.domain.Doctor;

public record DoctorResponse(
        Long id,
        Long userId,
        String firstName,
        String lastName,
        String email,
        String specialty,
        Long specialtyId,
        String licenseNumber,
        String biography,
        boolean active,
        List<DoctorSpecialtyResponse> specialties) {

    public static DoctorResponse from(Doctor doctor) {
        return from(doctor, false);
    }

    public static DoctorResponse publicView(Doctor doctor) {
        return from(doctor, true);
    }

    private static DoctorResponse from(Doctor doctor, boolean activeSpecialtiesOnly) {
        List<DoctorSpecialtyResponse> specialties = doctor.getSpecialties().stream()
                .filter(specialty -> !activeSpecialtiesOnly || specialty.isActive())
                .sorted(Comparator.comparing(
                        specialty -> specialty.getName(),
                        String.CASE_INSENSITIVE_ORDER))
                .map(DoctorSpecialtyResponse::from)
                .toList();
        DoctorSpecialtyResponse primarySpecialty = specialties.getFirst();
        return new DoctorResponse(
                doctor.getId(),
                doctor.getUser().getId(),
                doctor.getUser().getFirstName(),
                doctor.getUser().getLastName(),
                doctor.getUser().getEmail(),
                specialties.stream().map(DoctorSpecialtyResponse::name).collect(java.util.stream.Collectors.joining(", ")),
                primarySpecialty.id(),
                doctor.getLicenseNumber(),
                doctor.getBiography(),
                doctor.isActive(),
                specialties);
    }
}
