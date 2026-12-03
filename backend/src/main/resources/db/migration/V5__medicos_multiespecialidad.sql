CREATE TABLE doctor_specialties (
    doctor_id BIGINT NOT NULL,
    specialty_id BIGINT NOT NULL,
    CONSTRAINT pk_doctor_specialties PRIMARY KEY (doctor_id, specialty_id),
    CONSTRAINT fk_doctor_specialties_doctor FOREIGN KEY (doctor_id) REFERENCES doctors (id),
    CONSTRAINT fk_doctor_specialties_specialty FOREIGN KEY (specialty_id) REFERENCES specialties (id)
);

INSERT INTO doctor_specialties (doctor_id, specialty_id)
SELECT id, specialty_id
FROM doctors;

ALTER TABLE citas ADD COLUMN specialty_id BIGINT;

UPDATE citas
SET specialty_id = (
    SELECT doctor_specialties.specialty_id
    FROM doctor_specialties
    WHERE doctor_specialties.doctor_id = citas.doctor_id
);

ALTER TABLE citas MODIFY specialty_id BIGINT NOT NULL;
ALTER TABLE citas ADD CONSTRAINT fk_citas_specialty
    FOREIGN KEY (specialty_id) REFERENCES specialties (id);

ALTER TABLE doctors DROP FOREIGN KEY fk_doctors_specialty;
ALTER TABLE doctors DROP COLUMN specialty_id;
