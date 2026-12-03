package com.mediturno.backend.doctor.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.mediturno.backend.doctor.dto.AvailableDoctorUserResponse;
import com.mediturno.backend.doctor.dto.DoctorRequest;
import com.mediturno.backend.doctor.dto.DoctorOnboardingRequest;
import com.mediturno.backend.doctor.dto.DoctorResponse;
import com.mediturno.backend.doctor.dto.DoctorStatusRequest;
import com.mediturno.backend.doctor.service.DoctorService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/admin/doctors")
@Tag(name = "Administración de médicos", description = "Consulta y control de disponibilidad de médicos.")
@SecurityRequirement(name = "bearerAuth")
public class AdminDoctorController {

    private final DoctorService doctorService;

    public AdminDoctorController(DoctorService doctorService) {
        this.doctorService = doctorService;
    }

    @GetMapping
    public List<DoctorResponse> list() {
        return doctorService.listForAdmin();
    }

    @GetMapping("/available-users")
    public List<AvailableDoctorUserResponse> listAvailableUsers(
            @RequestParam(required = false) Long excludeDoctorId) {
        return doctorService.listAvailableDoctorUsers(excludeDoctorId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DoctorResponse create(@Valid @RequestBody DoctorRequest request) {
        return doctorService.create(request);
    }

    @PostMapping("/onboard")
    @ResponseStatus(HttpStatus.CREATED)
    public DoctorResponse onboard(@Valid @RequestBody DoctorOnboardingRequest request) {
        return doctorService.onboard(request);
    }

    @PutMapping("/{id}")
    public DoctorResponse update(@PathVariable Long id, @Valid @RequestBody DoctorRequest request) {
        return doctorService.update(id, request);
    }

    @PatchMapping("/{id}/status")
    public DoctorResponse updateStatus(
            @PathVariable Long id, @Valid @RequestBody DoctorStatusRequest request) {
        return doctorService.updateStatus(id, request.active());
    }
}
