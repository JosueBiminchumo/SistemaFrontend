package com.mediturno.backend.auth.security;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mediturno.backend.appointment.repository.AppointmentRepository;
import com.mediturno.backend.doctor.repository.DoctorRepository;
import com.mediturno.backend.doctor.repository.DoctorScheduleRepository;
import com.mediturno.backend.patient.repository.PatientRepository;
import com.mediturno.backend.specialty.repository.SpecialtyRepository;
import com.mediturno.backend.user.domain.User;
import com.mediturno.backend.user.domain.UserRole;
import com.mediturno.backend.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityAuthorizationIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AppointmentRepository appointmentRepository;

    @Autowired
    private DoctorScheduleRepository scheduleRepository;

    @Autowired
    private DoctorRepository doctorRepository;

    @Autowired
    private PatientRepository patientRepository;

    @Autowired
    private SpecialtyRepository specialtyRepository;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void clearUsers() {
        appointmentRepository.deleteAll();
        scheduleRepository.deleteAll();
        doctorRepository.deleteAll();
        patientRepository.deleteAll();
        specialtyRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void rejectsProtectedRouteWithoutToken() throws Exception {
        mockMvc.perform(get("/api/v1/patients/probe"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.path").value("/api/v1/patients/probe"))
                .andExpect(jsonPath("$.message").value("Se requiere autenticación válida."));
    }

    @Test
    void documentsPublicAndProtectedRoutesWithAccurateSecurity() throws Exception {
        MvcResult result = mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode specification = objectMapper.readTree(result.getResponse().getContentAsString());

        assertFalse(specification.has("security"));
        assertFalse(specification.path("paths").path("/api/v1/auth/login")
                .path("post").has("security"));
        assertFalse(specification.path("paths").path("/api/v1/doctors")
                .path("get").has("security"));
        assertFalse(specification.path("paths").path("/api/v1/specialties")
                .path("get").has("security"));
        assertTrue(specification.path("paths").path("/api/v1/specialties")
                .path("post").path("security").get(0).has("bearerAuth"));
        assertTrue(specification.path("paths").path("/api/v1/auth/me")
                .path("get").path("security").get(0).has("bearerAuth"));
        assertTrue(specification.path("paths").path("/api/v1/doctors/me/schedule")
                .path("get").path("security").get(0).has("bearerAuth"));
        assertTrue(specification.path("paths").path("/api/v1/appointments")
                .path("post").path("security").get(0).has("bearerAuth"));
    }

    @Test
    void acceptsPatientTokenOnPatientRoute() throws Exception {
        String token = registerAndGetToken();

        mockMvc.perform(get("/api/v1/patients/probe")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());
    }

    @Test
    void rejectsPatientTokenOnAdminRoute() throws Exception {
        String token = registerAndGetToken();

        mockMvc.perform(get("/api/v1/admin/probe")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    void allowsAdministratorOnAdminRoute() throws Exception {
        User admin = userRepository.saveAndFlush(User.create(
                "Alex", "Admin", "admin@example.com", passwordEncoder.encode("clave-segura"),
                UserRole.ADMIN, true));
        String token = jwtService.generateToken(admin);

        mockMvc.perform(get("/api/v1/admin/probe")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());
    }

    @Test
    void rejectsMalformedBearerToken() throws Exception {
        mockMvc.perform(get("/api/v1/patients/probe")
                        .header("Authorization", "Bearer no-es-un-jwt"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsExpiredBearerToken() throws Exception {
        mockMvc.perform(get("/api/v1/patients/probe")
                        .header("Authorization", "Bearer "
                                + SignedJwtTestTokens.expiredTokenFor("ana@example.com")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsTokenWithTamperedSignature() throws Exception {
        String token = SignedJwtTestTokens.tamperSignature(registerAndGetToken());

        mockMvc.perform(get("/api/v1/patients/probe")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    private String registerAndGetToken() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Ana","lastName":"Pérez","documentNumber":"12345678","birthDate":"1998-05-20","phone":"987654321","email":"ana@example.com","password":"clave-segura"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode response = objectMapper.readTree(result.getResponse().getContentAsString());
        return response.get("accessToken").asText();
    }
}
