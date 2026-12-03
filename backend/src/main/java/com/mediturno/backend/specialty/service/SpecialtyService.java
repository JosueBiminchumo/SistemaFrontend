package com.mediturno.backend.specialty.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.mediturno.backend.common.exception.ResourceConflictException;
import com.mediturno.backend.common.exception.ResourceNotFoundException;
import com.mediturno.backend.doctor.domain.Doctor;
import com.mediturno.backend.doctor.repository.DoctorRepository;
import com.mediturno.backend.specialty.dto.CreateSpecialtyRequest;
import com.mediturno.backend.specialty.domain.Specialty;
import com.mediturno.backend.specialty.dto.SpecialtyRequest;
import com.mediturno.backend.specialty.dto.SpecialtyResponse;
import com.mediturno.backend.specialty.repository.SpecialtyRepository;

@Service
public class SpecialtyService {

    private final SpecialtyRepository specialtyRepository;
    private final DoctorRepository doctorRepository;

    public SpecialtyService(SpecialtyRepository specialtyRepository, DoctorRepository doctorRepository) {
        this.specialtyRepository = specialtyRepository;
        this.doctorRepository = doctorRepository;
    }

    @Transactional(readOnly = true)
    public List<SpecialtyResponse> listActive() {
        return specialtyRepository.findAllAvailableForPatients().stream()
                .map(SpecialtyResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SpecialtyResponse> listAll() {
        return specialtyRepository.findAllByOrderByNameAsc().stream()
                .map(SpecialtyResponse::from)
                .toList();
    }

    @Transactional
    public SpecialtyResponse create(CreateSpecialtyRequest request) {
        String name = request.name().trim();
        ensureNameAvailable(name, null);
        List<Doctor> doctors = findActiveDoctors(request.doctorIds());
        Specialty specialty = specialtyRepository.saveAndFlush(
                new Specialty(name, normalizeDescription(request.description())));
        assignDoctors(specialty, doctors);
        return SpecialtyResponse.from(specialty);
    }

    @Transactional
    public SpecialtyResponse update(Long id, SpecialtyRequest request) {
        Specialty specialty = findById(id);
        String name = request.name().trim();
        ensureNameAvailable(name, id);
        specialty.update(name, normalizeDescription(request.description()));
        List<Doctor> doctors = findActiveDoctorsOrEmpty(request.doctorIds());
        assignDoctors(specialty, doctors);
        return SpecialtyResponse.from(specialtyRepository.saveAndFlush(specialty));
    }

    @Transactional
    public void deactivate(Long id) {
        Specialty specialty = findById(id);
        specialty.deactivate();
    }

    @Transactional
    public SpecialtyResponse updateStatus(Long id, boolean active, List<Long> doctorIds) {
        Specialty specialty = findById(id);
        if (active) {
            List<Doctor> doctors = findActiveDoctorsOrEmpty(doctorIds);
            assignDoctors(specialty, doctors);
            if (!doctorRepository.existsActiveDoctorForSpecialty(id)) {
                throw new ResourceConflictException(
                        "Asigna al menos un médico activo antes de habilitar esta especialidad.");
            }
            specialty.activate();
        } else {
            specialty.deactivate();
        }
        return SpecialtyResponse.from(specialtyRepository.saveAndFlush(specialty));
    }

    private List<Doctor> findActiveDoctors(List<Long> doctorIds) {
        if (doctorIds == null || doctorIds.isEmpty()) {
            throw new ResourceConflictException("Asigna al menos un médico activo a la especialidad.");
        }
        List<Doctor> doctors = findActiveDoctorsOrEmpty(doctorIds);
        if (doctors.size() != doctorIds.size()) {
            throw new ResourceNotFoundException("No existe uno de los médicos seleccionados.");
        }
        return doctors;
    }

    private List<Doctor> findActiveDoctorsOrEmpty(List<Long> doctorIds) {
        if (doctorIds == null || doctorIds.isEmpty()) {
            return List.of();
        }
        if (doctorIds.stream().distinct().count() != doctorIds.size()) {
            throw new ResourceConflictException("No repitas médicos al asignar la especialidad.");
        }
        List<Doctor> doctors = doctorRepository.findAllById(doctorIds);
        if (doctors.size() != doctorIds.size()) {
            throw new ResourceNotFoundException("No existe uno de los médicos seleccionados.");
        }
        if (doctors.stream().anyMatch(doctor -> !doctor.isActive() || !doctor.getUser().isActive())) {
            throw new ResourceConflictException("Solo puedes asignar médicos activos a una especialidad.");
        }
        return doctors;
    }

    private void assignDoctors(Specialty specialty, List<Doctor> doctors) {
        if (doctors.isEmpty()) {
            return;
        }
        doctors.forEach(doctor -> doctor.addSpecialty(specialty));
        doctorRepository.saveAllAndFlush(doctors);
    }

    private Specialty findById(Long id) {
        return specialtyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("No existe la especialidad solicitada."));
    }

    private void ensureNameAvailable(String name, Long currentId) {
        boolean exists = currentId == null
                ? specialtyRepository.existsByNameIgnoreCase(name)
                : specialtyRepository.existsByNameIgnoreCaseAndIdNot(name, currentId);
        if (exists) {
            throw new ResourceConflictException("Ya existe una especialidad con ese nombre.");
        }
    }

    private String normalizeDescription(String description) {
        return description == null || description.isBlank() ? null : description.trim();
    }
}
