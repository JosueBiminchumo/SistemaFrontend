package com.mediturno.backend.admin.service;

import java.util.Comparator;
import java.util.List;

import com.mediturno.backend.admin.dto.AdminUserResponse;
import com.mediturno.backend.patient.dto.PatientProfileResponse;
import com.mediturno.backend.patient.repository.PatientRepository;
import com.mediturno.backend.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminDirectoryService {

    private final UserRepository userRepository;
    private final PatientRepository patientRepository;

    public AdminDirectoryService(UserRepository userRepository, PatientRepository patientRepository) {
        this.userRepository = userRepository;
        this.patientRepository = patientRepository;
    }

    @Transactional(readOnly = true)
    public List<AdminUserResponse> listUsers() {
        return userRepository.findAllByOrderByLastNameAscFirstNameAsc().stream()
                .map(AdminUserResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PatientProfileResponse> listPatients() {
        return patientRepository.findAll().stream()
                .map(PatientProfileResponse::from)
                .sorted(Comparator.comparing(PatientProfileResponse::lastName, String.CASE_INSENSITIVE_ORDER)
                        .thenComparing(PatientProfileResponse::firstName, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }
}
