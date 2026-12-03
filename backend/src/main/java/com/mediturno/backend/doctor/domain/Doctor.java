package com.mediturno.backend.doctor.domain;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;

import com.mediturno.backend.specialty.domain.Specialty;
import com.mediturno.backend.user.domain.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "doctors", uniqueConstraints = {
        @UniqueConstraint(name = "uk_doctor_user", columnNames = "user_id"),
        @UniqueConstraint(name = "uk_doctor_license", columnNames = "license_number")
})
public class Doctor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
            name = "doctor_specialties",
            joinColumns = @JoinColumn(name = "doctor_id"),
            inverseJoinColumns = @JoinColumn(name = "specialty_id"))
    private Set<Specialty> specialties = new LinkedHashSet<>();

    @Column(name = "license_number", nullable = false, length = 50, unique = true)
    private String licenseNumber;

    @Column(length = 2000)
    private String biography;

    @Column(nullable = false)
    private boolean active;

    protected Doctor() {
    }

    public static Doctor create(
            User user, Collection<Specialty> specialties, String licenseNumber, String biography) {
        Doctor doctor = new Doctor();
        doctor.user = user;
        doctor.specialties.addAll(specialties);
        doctor.licenseNumber = licenseNumber;
        doctor.biography = biography;
        doctor.active = true;
        return doctor;
    }

    public static Doctor create(User user, Specialty specialty, String licenseNumber, String biography) {
        return create(user, Set.of(specialty), licenseNumber, biography);
    }

    public void update(User user, Collection<Specialty> specialties, String licenseNumber, String biography) {
        this.user = user;
        this.specialties.clear();
        this.specialties.addAll(specialties);
        this.licenseNumber = licenseNumber;
        this.biography = biography;
    }

    public void addSpecialty(Specialty specialty) {
        specialties.add(specialty);
    }

    public boolean hasSpecialty(Long specialtyId) {
        return specialties.stream().anyMatch(specialty -> specialty.getId().equals(specialtyId));
    }

    public void changeStatus(boolean active) {
        this.active = active;
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public Set<Specialty> getSpecialties() {
        return Set.copyOf(specialties);
    }

    public String getLicenseNumber() {
        return licenseNumber;
    }

    public String getBiography() {
        return biography;
    }

    public boolean isActive() {
        return active;
    }
}
