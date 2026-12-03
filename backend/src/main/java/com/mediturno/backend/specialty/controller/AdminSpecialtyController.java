package com.mediturno.backend.specialty.controller;

import java.util.List;

import com.mediturno.backend.specialty.dto.SpecialtyResponse;
import com.mediturno.backend.specialty.dto.SpecialtyStatusRequest;
import com.mediturno.backend.specialty.service.SpecialtyService;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/specialties")
@Tag(name = "Administración de especialidades", description = "Catálogo completo y control de estado.")
@SecurityRequirement(name = "bearerAuth")
public class AdminSpecialtyController {

    private final SpecialtyService specialtyService;

    public AdminSpecialtyController(SpecialtyService specialtyService) {
        this.specialtyService = specialtyService;
    }

    @GetMapping
    public List<SpecialtyResponse> list() {
        return specialtyService.listAll();
    }

    @PatchMapping("/{id}/status")
    public SpecialtyResponse updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody SpecialtyStatusRequest request) {
        return specialtyService.updateStatus(id, request.active(), request.doctorIds());
    }
}
