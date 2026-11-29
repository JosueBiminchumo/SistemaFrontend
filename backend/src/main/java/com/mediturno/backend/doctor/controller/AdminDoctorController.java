package com.mediturno.backend.doctor.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.mediturno.backend.doctor.dto.DoctorResponse;
import com.mediturno.backend.doctor.dto.DoctorStatusRequest;
import com.mediturno.backend.doctor.service.DoctorService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/admin/doctors")
public class AdminDoctorController {

    private final DoctorService doctorService;

    public AdminDoctorController(DoctorService doctorService) {
        this.doctorService = doctorService;
    }

    @GetMapping
    public List<DoctorResponse> list() {
        return doctorService.listForAdmin();
    }

    @PatchMapping("/{id}/status")
    public DoctorResponse updateStatus(
            @PathVariable Long id, @Valid @RequestBody DoctorStatusRequest request) {
        return doctorService.updateStatus(id, request.active());
    }
}
