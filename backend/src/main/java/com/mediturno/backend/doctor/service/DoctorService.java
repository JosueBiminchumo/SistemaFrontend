package com.mediturno.backend.doctor.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.Clock;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.mediturno.backend.appointment.domain.Appointment;
import com.mediturno.backend.appointment.domain.AppointmentStatus;
import com.mediturno.backend.appointment.repository.AppointmentRepository;
import com.mediturno.backend.common.exception.ResourceConflictException;
import com.mediturno.backend.common.exception.ResourceNotFoundException;
import com.mediturno.backend.auth.exception.EmailAlreadyRegisteredException;
import com.mediturno.backend.doctor.domain.Doctor;
import com.mediturno.backend.doctor.domain.DoctorSchedule;
import com.mediturno.backend.doctor.dto.AvailableDoctorUserResponse;
import com.mediturno.backend.doctor.dto.DoctorRequest;
import com.mediturno.backend.doctor.dto.DoctorOnboardingRequest;
import com.mediturno.backend.doctor.dto.DoctorResponse;
import com.mediturno.backend.doctor.dto.DoctorScheduleEntryResponse;
import com.mediturno.backend.doctor.dto.DoctorScheduleResponse;
import com.mediturno.backend.doctor.dto.DoctorScheduleUpdateRequest;
import com.mediturno.backend.doctor.repository.DoctorRepository;
import com.mediturno.backend.doctor.repository.DoctorScheduleRepository;
import com.mediturno.backend.specialty.domain.Specialty;
import com.mediturno.backend.specialty.repository.SpecialtyRepository;
import com.mediturno.backend.user.domain.User;
import com.mediturno.backend.user.domain.UserRole;
import com.mediturno.backend.user.repository.UserRepository;

@Service
public class DoctorService {

    private final DoctorRepository doctorRepository;
    private final DoctorScheduleRepository scheduleRepository;
    private final AppointmentRepository appointmentRepository;
    private final SpecialtyRepository specialtyRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    public DoctorService(
            DoctorRepository doctorRepository,
            DoctorScheduleRepository scheduleRepository,
            AppointmentRepository appointmentRepository,
            SpecialtyRepository specialtyRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            Clock clock) {
        this.doctorRepository = doctorRepository;
        this.scheduleRepository = scheduleRepository;
        this.appointmentRepository = appointmentRepository;
        this.specialtyRepository = specialtyRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<DoctorResponse> list(Long specialtyId) {
        List<Doctor> doctors = specialtyId == null
                ? doctorRepository.findAllActiveWithActiveSpecialties()
                : doctorRepository.findAllActiveWithSpecialty(specialtyId);
        return doctors.stream().map(DoctorResponse::publicView).toList();
    }

    @Transactional(readOnly = true)
    public List<DoctorResponse> listForAdmin() {
        return doctorRepository.findAllByOrderByUserLastNameAscUserFirstNameAsc().stream()
                .map(DoctorResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<AvailableDoctorUserResponse> listAvailableDoctorUsers(Long currentDoctorId) {
        Set<Long> linkedUserIds = new HashSet<>(doctorRepository.findLinkedUserIds());
        if (currentDoctorId != null) {
            Doctor currentDoctor = doctorRepository.findById(currentDoctorId)
                    .orElseThrow(() -> new ResourceNotFoundException("No existe el médico solicitado."));
            linkedUserIds.remove(currentDoctor.getUser().getId());
        }
        return userRepository.findAllByRoleAndActiveTrueOrderByLastNameAscFirstNameAsc(UserRole.DOCTOR).stream()
                .filter(user -> !linkedUserIds.contains(user.getId()))
                .map(AvailableDoctorUserResponse::from)
                .toList();
    }

    @Transactional
    public DoctorResponse create(DoctorRequest request) {
        User user = findAvailableDoctorUser(request.userId(), null);
        List<Specialty> specialties = findActiveSpecialties(request.selectedSpecialtyIds(), null);
        Doctor doctor = Doctor.create(
                user, specialties, request.licenseNumber().trim(), normalizeBiography(request.biography()));
        return DoctorResponse.from(doctorRepository.saveAndFlush(doctor));
    }

    @Transactional
    public DoctorResponse onboard(DoctorOnboardingRequest request) {
        List<Specialty> specialties = findActiveSpecialties(request.specialtyIds(), null);
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(email)) {
            throw new EmailAlreadyRegisteredException();
        }

        User user = User.create(
                request.firstName().trim(),
                request.lastName().trim(),
                email,
                passwordEncoder.encode(request.password()),
                UserRole.DOCTOR,
                true);
        User savedUser = userRepository.saveAndFlush(user);
        Doctor doctor = Doctor.create(
                savedUser,
                specialties,
                request.licenseNumber().trim(),
                normalizeBiography(request.biography()));
        return DoctorResponse.from(doctorRepository.saveAndFlush(doctor));
    }

    @Transactional
    public DoctorResponse update(Long id, DoctorRequest request) {
        Doctor doctor = doctorRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("No existe el médico solicitado."));
        User user = findAvailableDoctorUser(request.userId(), id);
        List<Specialty> specialties = findActiveSpecialties(request.selectedSpecialtyIds(), doctor);
        doctor.update(user, specialties, request.licenseNumber().trim(), normalizeBiography(request.biography()));
        return DoctorResponse.from(doctorRepository.saveAndFlush(doctor));
    }

    @Transactional
    public DoctorResponse updateStatus(Long id, boolean active) {
        // Reservations lock this same doctor row before creating an appointment.
        Doctor doctor = doctorRepository.findByIdForStatusUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("No existe el médico solicitado."));
        if (!active && doctor.isActive()
                && appointmentRepository.existsByDoctorIdAndStatusInAndEndAtAfter(
                        id,
                        Set.of(AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED),
                        LocalDateTime.now(clock))) {
            throw new ResourceConflictException(
                    "No se puede inhabilitar al médico porque tiene citas pendientes o confirmadas "
                            + "que aún no han finalizado. Reprograma o cancela esas citas primero.");
        }
        doctor.changeStatus(active);
        return DoctorResponse.from(doctorRepository.saveAndFlush(doctor));
    }

    @Transactional(readOnly = true)
    public DoctorResponse get(Long id) {
        return DoctorResponse.publicView(findActiveDoctor(id));
    }

    @Transactional(readOnly = true)
    public DoctorResponse getOwnProfile(String email) {
        Doctor doctor = doctorRepository.findByUserEmail(email)
                .filter(Doctor::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("No existe un perfil activo para este médico."));
        return DoctorResponse.from(doctor);
    }

    @Transactional(readOnly = true)
    public List<DoctorScheduleResponse> getSchedule(Long doctorId, LocalDate date) {
        findActiveDoctor(doctorId);
        LocalDateTime dayStart = date.atStartOfDay();
        LocalDateTime dayEnd = date.plusDays(1).atStartOfDay();
        List<Appointment> bookings = appointmentRepository.findBlockingAppointmentsForDoctorOnDay(
                doctorId,
                Set.of(AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED),
                dayStart,
                dayEnd);
        LocalDateTime now = LocalDateTime.now(clock);
        return scheduleRepository.findAllByDoctorIdAndDayOfWeekAndActiveTrueOrderByStartTimeAsc(
                        doctorId, date.getDayOfWeek())
                .stream()
                .map(schedule -> {
                    List<LocalTime> availableSlots = new java.util.ArrayList<>();
                    LocalTime slot = schedule.getStartTime();
                    while (!slot.plusMinutes(schedule.getSlotMinutes()).isAfter(schedule.getEndTime())) {
                        LocalDateTime slotStart = LocalDateTime.of(date, slot);
                        LocalDateTime slotEnd = slotStart.plusMinutes(schedule.getSlotMinutes());
                        boolean occupied = bookings.stream().anyMatch(appointment ->
                                appointment.getStartAt().isBefore(slotEnd)
                                        && appointment.getEndAt().isAfter(slotStart));
                        if (slotStart.isAfter(now) && !occupied) {
                            availableSlots.add(slot);
                        }
                        slot = slot.plusMinutes(schedule.getSlotMinutes());
                    }
                    return DoctorScheduleResponse.from(schedule, date, List.copyOf(availableSlots));
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DoctorScheduleEntryResponse> getOwnSchedule(String email) {
        Doctor doctor = doctorRepository.findByUserEmail(email)
                .filter(Doctor::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("No existe un perfil activo para este médico."));
        return scheduleRepository.findAllByDoctorIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(doctor.getId())
                .stream()
                .map(DoctorScheduleEntryResponse::from)
                .toList();
    }

    @Transactional
    public void replaceOwnSchedule(String email, List<DoctorScheduleUpdateRequest> requests) {
        Doctor doctor = doctorRepository.findByUserEmail(email)
                .filter(Doctor::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("No existe un perfil activo para este médico."));
        for (int i = 0; i < requests.size(); i++) {
            DoctorScheduleUpdateRequest first = requests.get(i);
            if (!first.startTime().isBefore(first.endTime())) {
                throw new ResourceConflictException("La hora de inicio debe ser anterior a la hora de fin.");
            }
            for (int j = i + 1; j < requests.size(); j++) {
                DoctorScheduleUpdateRequest second = requests.get(j);
                if (first.dayOfWeek() == second.dayOfWeek()
                        && first.startTime().isBefore(second.endTime())
                        && second.startTime().isBefore(first.endTime())) {
                    throw new ResourceConflictException("Los horarios del médico no pueden superponerse.");
                }
            }
        }
        scheduleRepository.deleteAllByDoctorId(doctor.getId());
        scheduleRepository.saveAll(requests.stream()
                .map(request -> new DoctorSchedule(
                        doctor,
                        request.dayOfWeek(),
                        request.startTime(),
                        request.endTime(),
                        request.slotMinutes()))
                .toList());
    }

    private Doctor findActiveDoctor(Long id) {
        return doctorRepository.findPubliclyAvailableById(id)
                .orElseThrow(() -> new ResourceNotFoundException("No existe el médico solicitado."));
    }

    private User findAvailableDoctorUser(Long userId, Long currentDoctorId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("No existe la cuenta seleccionada."));
        if (user.getRole() != UserRole.DOCTOR || !user.isActive()) {
            throw new ResourceConflictException("Debes seleccionar una cuenta DOCTOR activa.");
        }
        Doctor linkedDoctor = doctorRepository.findByUserId(userId).orElse(null);
        if (linkedDoctor != null && !linkedDoctor.getId().equals(currentDoctorId)) {
            throw new ResourceConflictException("La cuenta seleccionada ya está vinculada a otro médico.");
        }
        return user;
    }

    private List<Specialty> findActiveSpecialties(List<Long> specialtyIds, Doctor currentDoctor) {
        if (specialtyIds.isEmpty() || new HashSet<>(specialtyIds).size() != specialtyIds.size()) {
            throw new ResourceConflictException("Selecciona al menos una especialidad sin repetir.");
        }
        List<Specialty> specialties = specialtyRepository.findAllById(specialtyIds);
        if (specialties.size() != specialtyIds.size()) {
            throw new ResourceNotFoundException("No existe una de las especialidades seleccionadas.");
        }
        for (Specialty specialty : specialties) {
            if (!specialty.isActive()
                    && (currentDoctor == null || !currentDoctor.hasSpecialty(specialty.getId()))) {
                throw new ResourceConflictException("Debes seleccionar especialidades activas.");
            }
        }
        return specialties;
    }

    private String normalizeBiography(String biography) {
        return biography == null || biography.isBlank() ? null : biography.trim();
    }
}
