package com.mediturno.backend.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;

import com.mediturno.backend.appointment.repository.AppointmentRepository;
import com.mediturno.backend.auth.security.JwtService;
import com.mediturno.backend.doctor.domain.Doctor;
import com.mediturno.backend.doctor.repository.DoctorRepository;
import com.mediturno.backend.doctor.repository.DoctorScheduleRepository;
import com.mediturno.backend.patient.repository.PatientRepository;
import com.mediturno.backend.specialty.domain.Specialty;
import com.mediturno.backend.specialty.repository.SpecialtyRepository;
import com.mediturno.backend.user.domain.User;
import com.mediturno.backend.user.domain.UserRole;
import com.mediturno.backend.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AdminManagementIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private PatientRepository patientRepository;
    @Autowired private SpecialtyRepository specialtyRepository;
    @Autowired private DoctorRepository doctorRepository;
    @Autowired private DoctorScheduleRepository scheduleRepository;
    @Autowired private AppointmentRepository appointmentRepository;
    @Autowired private JwtService jwtService;
    @Autowired private JdbcTemplate jdbcTemplate;

    private User admin;
    private User patient;
    private User linkedDoctor;
    private User availableDoctor;
    private Specialty activeSpecialty;
    private Doctor doctor;
    private String adminToken;
    private String patientToken;

    @BeforeEach
    void setUp() {
        appointmentRepository.deleteAll();
        scheduleRepository.deleteAll();
        doctorRepository.deleteAll();
        patientRepository.deleteAll();
        specialtyRepository.deleteAll();
        userRepository.deleteAll();

        admin = saveUser("admin@management.test", UserRole.ADMIN);
        patient = saveUser("patient@management.test", UserRole.PATIENT);
        linkedDoctor = saveUser("linked-doctor@management.test", UserRole.DOCTOR);
        availableDoctor = saveUser("available-doctor@management.test", UserRole.DOCTOR);
        jdbcTemplate.update(
                "insert into patients (user_id, document_number, birth_date, phone, created_at, updated_at) "
                        + "values (?, ?, ?, ?, current_timestamp, current_timestamp)",
                patient.getId(), "12345678", LocalDate.of(1990, 1, 1), "987654321");
        activeSpecialty = specialtyRepository.saveAndFlush(new Specialty("Cardiología", "Corazón"));
        doctor = insertDoctor(linkedDoctor, activeSpecialty, "CMP-1");
        adminToken = jwtService.generateToken(admin);
        patientToken = jwtService.generateToken(patient);
    }

    @Test
    void adminCanListAndReactivateSpecialtiesWithoutRemovingDoctorRelations() throws Exception {
        Specialty inactiveSpecialty = specialtyRepository.saveAndFlush(new Specialty("Neurología", "Sistema nervioso"));
        inactiveSpecialty.deactivate();
        specialtyRepository.saveAndFlush(inactiveSpecialty);
        Doctor assignedDoctor = insertDoctor(availableDoctor, inactiveSpecialty, "CMP-2");

        mockMvc.perform(get("/api/v1/specialties"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
        mockMvc.perform(get("/api/v1/admin/specialties").header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        updateSpecialtyStatus(inactiveSpecialty.getId(), true)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));

        assertThat(doctorRepository.findById(assignedDoctor.getId()).orElseThrow().getSpecialty().getId())
                .isEqualTo(inactiveSpecialty.getId());
        mockMvc.perform(get("/api/v1/specialties"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
        mockMvc.perform(get("/api/v1/doctors"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        updateSpecialtyStatus(inactiveSpecialty.getId(), false)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));
        mockMvc.perform(get("/api/v1/doctors"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void doctorProfileMustLinkAnUnassignedActiveDoctorAccount() throws Exception {
        mockMvc.perform(get("/api/v1/admin/doctors/available-users").header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].email").value(availableDoctor.getEmail()));

        mockMvc.perform(post("/api/v1/admin/doctors")
                        .header("Authorization", bearer(adminToken))
                        .contentType("application/json")
                        .content("{\"userId\":" + availableDoctor.getId()
                                + ",\"specialtyId\":" + activeSpecialty.getId()
                                + ",\"licenseNumber\":\"CMP-3\",\"biography\":\"Cardiólogo\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(availableDoctor.getId()))
                .andExpect(jsonPath("$.email").value(availableDoctor.getEmail()));

        mockMvc.perform(get("/api/v1/admin/doctors/available-users").header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(post("/api/v1/admin/doctors")
                        .header("Authorization", bearer(adminToken))
                        .contentType("application/json")
                        .content("{\"userId\":" + patient.getId()
                                + ",\"specialtyId\":" + activeSpecialty.getId()
                                + ",\"licenseNumber\":\"CMP-4\",\"biography\":\"No\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void editingDoctorKeepsProfileIdAndAdminDirectoriesAreProtected() throws Exception {
        mockMvc.perform(put("/api/v1/admin/doctors/{id}", doctor.getId())
                        .header("Authorization", bearer(adminToken))
                        .contentType("application/json")
                        .content("{\"userId\":" + availableDoctor.getId()
                                + ",\"specialtyId\":" + activeSpecialty.getId()
                                + ",\"licenseNumber\":\"CMP-UPDATED\",\"biography\":\"Actualizado\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(doctor.getId()))
                .andExpect(jsonPath("$.userId").value(availableDoctor.getId()));

        mockMvc.perform(get("/api/v1/admin/users").header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].password").doesNotExist());
        mockMvc.perform(get("/api/v1/admin/patients").header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].email").value(patient.getEmail()));

        mockMvc.perform(get("/api/v1/admin/users").header("Authorization", bearer(patientToken)))
                .andExpect(status().isForbidden());
    }

    private org.springframework.test.web.servlet.ResultActions updateSpecialtyStatus(long id, boolean active)
            throws Exception {
        return mockMvc.perform(patch("/api/v1/admin/specialties/{id}/status", id)
                .header("Authorization", bearer(adminToken))
                .contentType("application/json")
                .content("{\"active\":" + active + "}"));
    }

    private User saveUser(String email, UserRole role) {
        String firstName = email.substring(0, email.indexOf('@'));
        return userRepository.saveAndFlush(User.create(
                firstName, "Test", email, "$2a$10$abcdefghijklmnopqrstuv", role, true));
    }

    private Doctor insertDoctor(User user, Specialty specialty, String license) {
        jdbcTemplate.update(
                "insert into doctors (user_id, specialty_id, license_number, biography, active) "
                        + "values (?, ?, ?, ?, true)",
                user.getId(), specialty.getId(), license, "Especialista");
        return doctorRepository.findByUserEmail(user.getEmail()).orElseThrow();
    }

    private static String bearer(String token) {
        return "Bearer " + token;
    }
}
