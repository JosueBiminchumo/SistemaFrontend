package com.mediturno.backend.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

import com.mediturno.backend.appointment.domain.Appointment;
import com.mediturno.backend.appointment.domain.AppointmentStatus;
import com.mediturno.backend.appointment.repository.AppointmentRepository;
import com.mediturno.backend.auth.security.JwtService;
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
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DoctorStatusIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private UserRepository userRepository;
    @Autowired private PatientRepository patientRepository;
    @Autowired private SpecialtyRepository specialtyRepository;
    @Autowired private DoctorRepository doctorRepository;
    @Autowired private DoctorScheduleRepository scheduleRepository;
    @Autowired private AppointmentRepository appointmentRepository;
    @Autowired private JwtService jwtService;
    @Autowired private Clock clock;

    private User patientUser;
    private long doctorId;
    private long inactiveDoctorId;
    private long specialtyId;
    private LocalDate appointmentDate;
    private String adminToken;
    private String doctorToken;
    private String patientToken;

    @BeforeEach
    void setUp() {
        appointmentRepository.deleteAll();
        scheduleRepository.deleteAll();
        doctorRepository.deleteAll();
        patientRepository.deleteAll();
        specialtyRepository.deleteAll();
        userRepository.deleteAll();

        User admin = saveUser("status-admin@mediturno.test", UserRole.ADMIN);
        patientUser = saveUser("status-patient@mediturno.test", UserRole.PATIENT);
        User doctor = saveUser("status-doctor@mediturno.test", UserRole.DOCTOR);
        User inactiveDoctor = saveUser("status-inactive@mediturno.test", UserRole.DOCTOR);
        jdbcTemplate.update(
                "insert into patients (user_id, document_number, birth_date, phone, created_at, updated_at) "
                        + "values (?, ?, ?, ?, current_timestamp, current_timestamp)",
                patientUser.getId(), "87654321", LocalDate.of(1990, 1, 1), "999999999");
        Specialty specialty = specialtyRepository.saveAndFlush(new Specialty("Cardiología", "Corazón"));
        specialtyId = specialty.getId();
        doctorId = insertDoctor(doctor, specialty.getId(), "CMP-STATUS-1", true);
        inactiveDoctorId = insertDoctor(inactiveDoctor, specialty.getId(), "CMP-STATUS-2", false);
        appointmentDate = LocalDate.now(clock).plusDays(2);
        jdbcTemplate.update(
                "insert into doctor_schedules (doctor_id, day_of_week, start_time, end_time, slot_minutes, active) "
                        + "values (?, ?, ?, ?, ?, ?)",
                doctorId, appointmentDate.getDayOfWeek().name(), LocalTime.of(9, 0), LocalTime.of(12, 0), 30, true);
        adminToken = jwtService.generateToken(admin);
        doctorToken = jwtService.generateToken(doctor);
        patientToken = jwtService.generateToken(patientUser);
    }

    @Test
    void adminCanPersistStatusChangesAndInactiveDoctorCannotBeViewedOrBooked() throws Exception {
        mockMvc.perform(get("/api/v1/admin/doctors").header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[?(@.id == " + inactiveDoctorId + ")].active").value(hasItem(false)));

        changeStatus(doctorId, false, adminToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(doctorId))
                .andExpect(jsonPath("$.active").value(false));
        assertThat(persistedActive()).isFalse();

        mockMvc.perform(get("/api/v1/admin/doctors").header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[?(@.id == " + doctorId + ")].active").value(hasItem(false)));
        mockMvc.perform(get("/api/v1/doctors"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(get("/api/v1/doctors/{id}", doctorId)).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/doctors/{id}/schedule", doctorId)
                        .param("date", appointmentDate.toString()))
                .andExpect(status().isNotFound());
        bookAppointment().andExpect(status().isNotFound());
        assertThat(appointmentRepository.count()).isZero();

        changeStatus(doctorId, true, adminToken)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));
        assertThat(persistedActive()).isTrue();
        mockMvc.perform(get("/api/v1/doctors"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(doctorId));
        bookAppointment().andExpect(status().isCreated());
    }

    @Test
    void administrativeDoctorRoutesRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/admin/doctors")).andExpect(status().isUnauthorized());
        mockMvc.perform(patch("/api/v1/admin/doctors/{id}/status", doctorId)
                        .contentType("application/json").content("{\"active\":false}"))
                .andExpect(status().isUnauthorized());
        assertThat(persistedActive()).isTrue();
    }

    @ParameterizedTest
    @EnumSource(value = UserRole.class, names = {"PATIENT", "DOCTOR"})
    void patientAndDoctorCannotReadAdminListOrChangeStatus(UserRole role) throws Exception {
        String token = role == UserRole.PATIENT ? patientToken : doctorToken;
        mockMvc.perform(get("/api/v1/admin/doctors").header("Authorization", bearer(token)))
                .andExpect(status().isForbidden());
        changeStatus(doctorId, false, token).andExpect(status().isForbidden());
        assertThat(persistedActive()).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"active\":null}"})
    void statusRequestRequiresANonNullBoolean(String body) throws Exception {
        mockMvc.perform(patch("/api/v1/admin/doctors/{id}/status", doctorId)
                        .header("Authorization", bearer(adminToken))
                        .contentType("application/json").content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.details.active").exists());
        assertThat(persistedActive()).isTrue();
    }

    @Test
    void changingAnUnknownDoctorReturnsNotFound() throws Exception {
        changeStatus(Long.MAX_VALUE, false, adminToken).andExpect(status().isNotFound());
    }

    @ParameterizedTest
    @EnumSource(value = AppointmentStatus.class, names = {"PENDING", "CONFIRMED"})
    void futurePendingOrConfirmedAppointmentPreventsDisabling(AppointmentStatus status) throws Exception {
        Appointment booking = saveAppointment(status, appointmentDate.atTime(10, 0));
        changeStatus(doctorId, false, adminToken)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", containsString("citas pendientes o confirmadas")));
        assertThat(persistedActive()).isTrue();
        assertThat(appointmentRepository.findById(booking.getId()).orElseThrow().getStatus()).isEqualTo(status);
    }

    @Test
    void appointmentInProgressAlsoPreventsDisabling() throws Exception {
        saveAppointment(AppointmentStatus.CONFIRMED, LocalDateTime.now(clock).minusMinutes(10));
        changeStatus(doctorId, false, adminToken).andExpect(status().isConflict());
        assertThat(persistedActive()).isTrue();
    }

    @ParameterizedTest
    @EnumSource(value = AppointmentStatus.class, names = {"CANCELLED", "COMPLETED"})
    void futureCancelledOrCompletedAppointmentDoesNotPreventDisabling(AppointmentStatus status) throws Exception {
        saveAppointment(status, appointmentDate.atTime(10, 0));
        changeStatus(doctorId, false, adminToken).andExpect(status().isOk());
        assertThat(persistedActive()).isFalse();
    }

    @ParameterizedTest
    @EnumSource(value = AppointmentStatus.class, names = {"PENDING", "CONFIRMED"})
    void pastAppointmentDoesNotPreventDisabling(AppointmentStatus status) throws Exception {
        saveAppointment(status, LocalDateTime.now(clock).minusDays(1));
        changeStatus(doctorId, false, adminToken).andExpect(status().isOk());
        assertThat(persistedActive()).isFalse();
    }

    private org.springframework.test.web.servlet.ResultActions changeStatus(long id, boolean active, String token)
            throws Exception {
        return mockMvc.perform(patch("/api/v1/admin/doctors/{id}/status", id)
                .header("Authorization", bearer(token))
                .contentType("application/json").content("{\"active\":" + active + "}"));
    }

    private org.springframework.test.web.servlet.ResultActions bookAppointment() throws Exception {
        return mockMvc.perform(post("/api/v1/appointments")
                .header("Authorization", bearer(patientToken))
                .contentType("application/json")
                .content("{\"doctorId\":" + doctorId + ",\"startAt\":\""
                        + appointmentDate.atTime(9, 0) + "\",\"reason\":\"Consulta de control\"}"));
    }

    private Appointment saveAppointment(AppointmentStatus status, LocalDateTime start) {
        Appointment booking = new Appointment(
                patientRepository.findById(patientUser.getId()).orElseThrow(),
                doctorRepository.findById(doctorId).orElseThrow(),
                specialtyRepository.findById(specialtyId).orElseThrow(),
                start,
                start.plusMinutes(30),
                "Control");
        if (status == AppointmentStatus.CANCELLED) {
            booking.cancel();
        } else if (status == AppointmentStatus.CONFIRMED || status == AppointmentStatus.COMPLETED) {
            booking.confirm();
            if (status == AppointmentStatus.COMPLETED) {
                booking.complete();
            }
        }
        return appointmentRepository.saveAndFlush(booking);
    }

    private boolean persistedActive() {
        return Boolean.TRUE.equals(jdbcTemplate.queryForObject(
                "select active from doctors where id = ?", Boolean.class, doctorId));
    }

    private long insertDoctor(User user, long specialtyId, String license, boolean active) {
        jdbcTemplate.update(
                "insert into doctors (user_id, license_number, biography, active) values (?, ?, ?, ?)",
                user.getId(), license, "Especialista", active);
        long doctorId = jdbcTemplate.queryForObject(
                "select id from doctors where user_id = ?", Long.class, user.getId());
        jdbcTemplate.update(
                "insert into doctor_specialties (doctor_id, specialty_id) values (?, ?)",
                doctorId, specialtyId);
        return doctorId;
    }

    private User saveUser(String email, UserRole role) {
        return userRepository.saveAndFlush(User.create(
                email.substring(0, email.indexOf('@')), "Test", email,
                "$2a$10$abcdefghijklmnopqrstuv", role, true));
    }

    private static String bearer(String token) {
        return "Bearer " + token;
    }
}
