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
import org.springframework.security.crypto.password.PasswordEncoder;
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
    @Autowired private PasswordEncoder passwordEncoder;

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

        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from doctor_specialties where doctor_id = ? and specialty_id = ?",
                Integer.class, assignedDoctor.getId(), inactiveSpecialty.getId()))
                .isEqualTo(1);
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
    void adminCanCreateDoctorAccountAndPasswordWithSeveralSpecialties() throws Exception {
        Specialty secondSpecialty = specialtyRepository.saveAndFlush(new Specialty("Neurología", "Sistema nervioso"));

        mockMvc.perform(post("/api/v1/admin/doctors/onboard")
                        .header("Authorization", bearer(adminToken))
                        .contentType("application/json")
                        .content("{\"firstName\":\"Elena\",\"lastName\":\"Médica\","
                                + "\"email\":\"elena@management.test\",\"password\":\"clave-segura-123\","
                                + "\"specialtyIds\":[" + activeSpecialty.getId() + "," + secondSpecialty.getId() + "],"
                                + "\"licenseNumber\":\"CMP-NEW\",\"biography\":\"Especialista\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.specialties.length()").value(2))
                .andExpect(jsonPath("$.password").doesNotExist());

        User createdUser = userRepository.findByEmail("elena@management.test").orElseThrow();
        assertThat(createdUser.getRole()).isEqualTo(UserRole.DOCTOR);
        assertThat(passwordEncoder.matches("clave-segura-123", createdUser.getPasswordHash())).isTrue();
        assertThat(doctorRepository.findByUserId(createdUser.getId())).isPresent();
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType("application/json")
                        .content("{\"email\":\"elena@management.test\",\"password\":\"clave-segura-123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("DOCTOR"));
    }

    @Test
    void doctorOwnProfileShowsAllAdminAssignedSpecialtiesIncludingInactiveOnes() throws Exception {
        Specialty inactiveSpecialty = specialtyRepository.saveAndFlush(new Specialty("Neurología", "Sistema nervioso"));
        inactiveSpecialty.deactivate();
        specialtyRepository.saveAndFlush(inactiveSpecialty);
        jdbcTemplate.update(
                "insert into doctor_specialties (doctor_id, specialty_id) values (?, ?)",
                doctor.getId(), inactiveSpecialty.getId());
        String doctorToken = jwtService.generateToken(linkedDoctor);

        mockMvc.perform(get("/api/v1/doctors/me/profile")
                        .header("Authorization", bearer(doctorToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.specialties.length()").value(2))
                .andExpect(jsonPath("$.specialties[?(@.name == 'Neurología')].active").value(false));

        mockMvc.perform(get("/api/v1/doctors/me/profile")
                        .header("Authorization", bearer(patientToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/doctors/me/profile"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void newSpecialtyRequiresAnActiveDoctorAndAddsItWithoutReplacingExistingSpecialties() throws Exception {
        mockMvc.perform(post("/api/v1/specialties")
                        .header("Authorization", bearer(adminToken))
                        .contentType("application/json")
                        .content("{\"name\":\"Neurología\",\"description\":\"Sistema nervioso\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/specialties")
                        .header("Authorization", bearer(adminToken))
                        .contentType("application/json")
                        .content("{\"name\":\"Neurología\",\"description\":\"Sistema nervioso\","
                                + "\"doctorIds\":[" + doctor.getId() + "]}"))
                .andExpect(status().isCreated());

        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from doctor_specialties where doctor_id = ?",
                Integer.class, doctor.getId()))
                .isEqualTo(2);
    }

    @Test
    void editingSpecialtyAddsDoctorsWithoutRemovingExistingAssignments() throws Exception {
        Doctor secondDoctor = insertDoctor(availableDoctor, activeSpecialty, "CMP-EDIT");

        mockMvc.perform(post("/api/v1/specialties")
                        .header("Authorization", bearer(adminToken))
                        .contentType("application/json")
                        .content("{\"name\":\"Neurología\",\"description\":\"Sistema nervioso\","
                                + "\"doctorIds\":[" + doctor.getId() + "]}"))
                .andExpect(status().isCreated());

        long specialtyId = jdbcTemplate.queryForObject(
                "select id from specialties where name = ?", Long.class, "Neurología");
        mockMvc.perform(put("/api/v1/specialties/{id}", specialtyId)
                        .header("Authorization", bearer(adminToken))
                        .contentType("application/json")
                        .content("{\"name\":\"Neurología\",\"description\":\"Sistema nervioso actualizado\","
                                + "\"doctorIds\":[" + secondDoctor.getId() + "]}"))
                .andExpect(status().isOk());

        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from doctor_specialties where specialty_id = ?",
                Integer.class, specialtyId))
                .isEqualTo(2);
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from doctor_specialties where doctor_id = ? and specialty_id = ?",
                Integer.class, doctor.getId(), specialtyId))
                .isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from doctor_specialties where doctor_id = ? and specialty_id = ?",
                Integer.class, secondDoctor.getId(), specialtyId))
                .isEqualTo(1);
    }

    @Test
    void activatingSpecialtyCanAssignAnActiveDoctorInTheSameRequest() throws Exception {
        Specialty inactiveSpecialty = specialtyRepository.saveAndFlush(new Specialty("Neurología", "Sistema nervioso"));
        inactiveSpecialty.deactivate();
        specialtyRepository.saveAndFlush(inactiveSpecialty);

        mockMvc.perform(patch("/api/v1/admin/specialties/{id}/status", inactiveSpecialty.getId())
                        .header("Authorization", bearer(adminToken))
                        .contentType("application/json")
                        .content("{\"active\":true,\"doctorIds\":[" + doctor.getId() + "]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));

        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from doctor_specialties where doctor_id = ? and specialty_id = ?",
                Integer.class, doctor.getId(), inactiveSpecialty.getId()))
                .isEqualTo(1);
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
                "insert into doctors (user_id, license_number, biography, active) values (?, ?, ?, true)",
                user.getId(), license, "Especialista");
        long doctorId = jdbcTemplate.queryForObject(
                "select id from doctors where user_id = ?", Long.class, user.getId());
        jdbcTemplate.update(
                "insert into doctor_specialties (doctor_id, specialty_id) values (?, ?)",
                doctorId, specialty.getId());
        return doctorRepository.findByUserEmail(user.getEmail()).orElseThrow();
    }

    private static String bearer(String token) {
        return "Bearer " + token;
    }
}
