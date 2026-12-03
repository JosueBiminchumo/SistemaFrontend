package com.mediturno.backend.admin.controller;

import java.util.List;

import com.mediturno.backend.admin.dto.AdminUserResponse;
import com.mediturno.backend.admin.service.AdminDirectoryService;
import com.mediturno.backend.patient.dto.PatientProfileResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin")
@Tag(name = "Directorios administrativos", description = "Consulta de usuarios y pacientes.")
@SecurityRequirement(name = "bearerAuth")
public class AdminDirectoryController {

    private final AdminDirectoryService adminDirectoryService;

    public AdminDirectoryController(AdminDirectoryService adminDirectoryService) {
        this.adminDirectoryService = adminDirectoryService;
    }

    @GetMapping("/users")
    public List<AdminUserResponse> listUsers() {
        return adminDirectoryService.listUsers();
    }

    @GetMapping("/patients")
    public List<PatientProfileResponse> listPatients() {
        return adminDirectoryService.listPatients();
    }
}
