package com.mediturno.backend.specialty.repository;

import java.util.List;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaRepository;

import com.mediturno.backend.specialty.domain.Specialty;

public interface SpecialtyRepository extends JpaRepository<Specialty, Long> {

    List<Specialty> findAllByActiveTrueOrderByNameAsc();

    @Query("select s from Specialty s where s.active = true and exists "
            + "(select d.id from Doctor d join d.specialties assigned "
            + "where assigned = s and d.active = true and d.user.active = true) order by s.name asc")
    List<Specialty> findAllAvailableForPatients();

    List<Specialty> findAllByOrderByNameAsc();

    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndIdNot(String name, Long id);

    long countByActiveTrue();
}
