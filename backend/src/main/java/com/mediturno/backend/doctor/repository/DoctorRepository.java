package com.mediturno.backend.doctor.repository;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.mediturno.backend.doctor.domain.Doctor;

public interface DoctorRepository extends JpaRepository<Doctor, Long> {

    List<Doctor> findAllByOrderByUserLastNameAscUserFirstNameAsc();

    @Query("select d from Doctor d "
            + "where d.active = true and d.user.active = true "
            + "and exists (select d2.id from Doctor d2 join d2.specialties s "
            + "where d2.id = d.id and s.active = true) "
            + "order by d.user.lastName asc, d.user.firstName asc")
    List<Doctor> findAllActiveWithActiveSpecialties();

    @Query("select d from Doctor d "
            + "where d.active = true and d.user.active = true "
            + "and exists (select d2.id from Doctor d2 join d2.specialties s "
            + "where d2.id = d.id and s.active = true and s.id = :specialtyId) "
            + "order by d.user.lastName asc, d.user.firstName asc")
    List<Doctor> findAllActiveWithSpecialty(@Param("specialtyId") Long specialtyId);

    @Query("select distinct d from Doctor d join d.specialties s "
            + "where d.id = :id and d.active = true and d.user.active = true and s.active = true")
    Optional<Doctor> findPubliclyAvailableById(@Param("id") Long id);

    Optional<Doctor> findByUserEmail(String email);

    Optional<Doctor> findByUserId(Long userId);

    @Query("select count(d) > 0 from Doctor d join d.specialties s "
            + "where s.id = :specialtyId and d.active = true and d.user.active = true")
    boolean existsActiveDoctorForSpecialty(@Param("specialtyId") Long specialtyId);

    @Query("select d.user.id from Doctor d")
    List<Long> findLinkedUserIds();

    long countByActiveTrue();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Doctor d where d.id = :id and d.active = true and d.user.active = true")
    Optional<Doctor> findActiveByIdForUpdate(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Doctor d where d.id = :id")
    Optional<Doctor> findByIdForStatusUpdate(@Param("id") Long id);
}
