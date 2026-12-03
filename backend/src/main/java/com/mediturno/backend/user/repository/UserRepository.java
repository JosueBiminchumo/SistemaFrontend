package com.mediturno.backend.user.repository;

import java.util.Optional;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.mediturno.backend.user.domain.User;
import com.mediturno.backend.user.domain.UserRole;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    List<User> findAllByRoleAndActiveTrueOrderByLastNameAscFirstNameAsc(UserRole role);

    List<User> findAllByOrderByLastNameAscFirstNameAsc();
}
