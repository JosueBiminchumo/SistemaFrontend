-- Synthetic data for a dedicated MySQL 8 demo database only.
-- All accounts use an unknown BCrypt password and are not login accounts.
-- This script only inserts missing rows; it does not modify or delete existing data.

SET @demo_previous_time_zone = @@SESSION.time_zone;
SET SESSION time_zone = '-05:00';
SET @demo_password_hash = '$2a$10$MMflg/17jPK5cTxphMBWG.TCH1k6og3XyYRWX6oIhg79oCA7uDHQK';

START TRANSACTION;

INSERT INTO users (
    first_name, last_name, email, password_hash, role, active, created_at, updated_at
)
SELECT demo.first_name, demo.last_name, demo.email, @demo_password_hash, 'ADMIN', TRUE,
       DATE_SUB(CURRENT_TIMESTAMP(6), INTERVAL 210 DAY),
       DATE_SUB(CURRENT_TIMESTAMP(6), INTERVAL 210 DAY)
FROM (
    SELECT 'Administración' AS first_name, 'Demo Uno' AS last_name,
           'admin.demo.01@mediturno.invalid' AS email
    UNION ALL
    SELECT 'Coordinación', 'Demo Dos', 'admin.demo.02@mediturno.invalid'
) demo
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.email = demo.email);

INSERT INTO specialties (name, description, active, created_at)
SELECT catalog.name, catalog.description, TRUE, CURRENT_TIMESTAMP(6)
FROM (
    SELECT 'Cardiología' AS name, 'Atención cardiovascular' AS description
    UNION ALL SELECT 'Medicina General', 'Atención médica general'
    UNION ALL SELECT 'Pediatría', 'Atención de niñas y niños'
    UNION ALL SELECT 'Dermatología', 'Atención de la piel'
    UNION ALL SELECT 'Ginecología', 'Salud integral de la mujer'
    UNION ALL SELECT 'Traumatología', 'Atención del sistema musculoesquelético'
    UNION ALL SELECT 'Neurología', 'Atención del sistema nervioso'
    UNION ALL SELECT 'Oftalmología', 'Atención de la salud visual'
    UNION ALL SELECT 'Endocrinología', 'Atención del sistema endocrino'
    UNION ALL SELECT 'Gastroenterología', 'Atención del sistema digestivo'
) catalog
WHERE NOT EXISTS (SELECT 1 FROM specialties s WHERE s.name = catalog.name);

INSERT INTO users (
    first_name, last_name, email, password_hash, role, active, created_at, updated_at
)
WITH RECURSIVE sequence (n) AS (
    SELECT 1
    UNION ALL
    SELECT n + 1 FROM sequence WHERE n < 20
)
SELECT
    CASE MOD(n - 1, 10)
        WHEN 0 THEN 'Valeria' WHEN 1 THEN 'Diego' WHEN 2 THEN 'Camila'
        WHEN 3 THEN 'Andrés' WHEN 4 THEN 'Luciana' WHEN 5 THEN 'Mateo'
        WHEN 6 THEN 'Daniela' WHEN 7 THEN 'Joaquín' WHEN 8 THEN 'Mariana'
        ELSE 'Gabriel'
    END,
    CASE MOD(n - 1, 10)
        WHEN 0 THEN 'Salazar' WHEN 1 THEN 'Mendoza' WHEN 2 THEN 'Vargas'
        WHEN 3 THEN 'Rojas' WHEN 4 THEN 'Castillo' WHEN 5 THEN 'Paredes'
        WHEN 6 THEN 'Navarro' WHEN 7 THEN 'Cárdenas' WHEN 8 THEN 'Herrera'
        ELSE 'Campos'
    END,
    CONCAT('doctor.demo.', LPAD(n, 3, '0'), '@mediturno.invalid'),
    @demo_password_hash, 'DOCTOR', TRUE,
    DATE_SUB(CURRENT_TIMESTAMP(6), INTERVAL (210 + MOD(n - 1, 30)) DAY),
    DATE_SUB(CURRENT_TIMESTAMP(6), INTERVAL (210 + MOD(n - 1, 30)) DAY)
FROM sequence
WHERE NOT EXISTS (
    SELECT 1 FROM users u
    WHERE u.email = CONCAT('doctor.demo.', LPAD(n, 3, '0'), '@mediturno.invalid')
);

INSERT INTO doctors (user_id, license_number, biography, active)
WITH RECURSIVE sequence (n) AS (
    SELECT 1
    UNION ALL
    SELECT n + 1 FROM sequence WHERE n < 20
)
SELECT u.id, CONCAT('CMP-DEMO-', LPAD(100 + sequence.n, 3, '0')),
       CONCAT('Profesional ficticio de ', s.name, ' para demostración.'), TRUE
FROM sequence
JOIN users u
  ON u.email = CONCAT('doctor.demo.', LPAD(sequence.n, 3, '0'), '@mediturno.invalid')
JOIN specialties s
  ON s.name = CASE MOD(sequence.n - 1, 10)
      WHEN 0 THEN 'Cardiología'
      WHEN 1 THEN 'Medicina General'
      WHEN 2 THEN 'Pediatría'
      WHEN 3 THEN 'Dermatología'
      WHEN 4 THEN 'Ginecología'
      WHEN 5 THEN 'Traumatología'
      WHEN 6 THEN 'Neurología'
      WHEN 7 THEN 'Oftalmología'
      WHEN 8 THEN 'Endocrinología'
      ELSE 'Gastroenterología'
  END
WHERE NOT EXISTS (
    SELECT 1 FROM doctors d
    WHERE d.user_id = u.id
       OR d.license_number = CONCAT('CMP-DEMO-', LPAD(100 + sequence.n, 3, '0'))
);

INSERT INTO doctor_specialties (doctor_id, specialty_id)
WITH RECURSIVE sequence (n) AS (
    SELECT 1
    UNION ALL
    SELECT n + 1 FROM sequence WHERE n < 20
)
SELECT d.id, s.id
FROM sequence
JOIN users u
  ON u.email = CONCAT('doctor.demo.', LPAD(sequence.n, 3, '0'), '@mediturno.invalid')
JOIN doctors d ON d.user_id = u.id
JOIN specialties s
  ON s.name = CASE MOD(sequence.n - 1, 10)
      WHEN 0 THEN 'Cardiología'
      WHEN 1 THEN 'Medicina General'
      WHEN 2 THEN 'Pediatría'
      WHEN 3 THEN 'Dermatología'
      WHEN 4 THEN 'Ginecología'
      WHEN 5 THEN 'Traumatología'
      WHEN 6 THEN 'Neurología'
      WHEN 7 THEN 'Oftalmología'
      WHEN 8 THEN 'Endocrinología'
      ELSE 'Gastroenterología'
  END
WHERE NOT EXISTS (
    SELECT 1 FROM doctor_specialties existing
    WHERE existing.doctor_id = d.id AND existing.specialty_id = s.id
);

INSERT INTO doctor_schedules (
    doctor_id, day_of_week, start_time, end_time, slot_minutes, active
)
SELECT d.id, days.day_of_week, '08:00:00', '17:00:00', 30, TRUE
FROM doctors d
JOIN users u ON u.id = d.user_id
CROSS JOIN (
    SELECT 'MONDAY' AS day_of_week
    UNION ALL SELECT 'TUESDAY'
    UNION ALL SELECT 'WEDNESDAY'
    UNION ALL SELECT 'THURSDAY'
    UNION ALL SELECT 'FRIDAY'
) days
WHERE u.email LIKE 'doctor.demo.%@mediturno.invalid'
  AND NOT EXISTS (
      SELECT 1 FROM doctor_schedules existing
      WHERE existing.doctor_id = d.id
        AND existing.day_of_week = days.day_of_week
        AND existing.active = TRUE
  );

INSERT INTO users (
    first_name, last_name, email, password_hash, role, active, created_at, updated_at
)
WITH RECURSIVE sequence (n) AS (
    SELECT 1
    UNION ALL
    SELECT n + 1 FROM sequence WHERE n < 100
)
SELECT
    CASE MOD(n - 1, 10)
        WHEN 0 THEN 'Andrea' WHEN 1 THEN 'Luis' WHEN 2 THEN 'Rosa'
        WHEN 3 THEN 'Carlos' WHEN 4 THEN 'Mía' WHEN 5 THEN 'José'
        WHEN 6 THEN 'Sofía' WHEN 7 THEN 'Bruno' WHEN 8 THEN 'Elena'
        ELSE 'Martín'
    END,
    CASE MOD(n - 1, 10)
        WHEN 0 THEN 'Flores' WHEN 1 THEN 'Quispe' WHEN 2 THEN 'García'
        WHEN 3 THEN 'Díaz' WHEN 4 THEN 'Romero' WHEN 5 THEN 'Torres'
        WHEN 6 THEN 'Medina' WHEN 7 THEN 'Silva' WHEN 8 THEN 'León'
        ELSE 'Reyes'
    END,
    CONCAT('patient.demo.', LPAD(n, 3, '0'), '@mediturno.invalid'),
    @demo_password_hash, 'PATIENT', TRUE,
    DATE_SUB(CURRENT_TIMESTAMP(6), INTERVAL (200 + MOD(n - 1, 30)) DAY),
    DATE_SUB(CURRENT_TIMESTAMP(6), INTERVAL (200 + MOD(n - 1, 30)) DAY)
FROM sequence
WHERE NOT EXISTS (
    SELECT 1 FROM users u
    WHERE u.email = CONCAT('patient.demo.', LPAD(n, 3, '0'), '@mediturno.invalid')
);

INSERT INTO patients (user_id, document_number, birth_date, phone, created_at, updated_at)
WITH RECURSIVE sequence (n) AS (
    SELECT 1
    UNION ALL
    SELECT n + 1 FROM sequence WHERE n < 100
)
SELECT u.id,
       CONCAT('9', LPAD(1000000 + sequence.n, 7, '0')),
       DATE_SUB(CURDATE(), INTERVAL (24 + MOD(sequence.n - 1, 50)) YEAR),
       CONCAT('9', LPAD(10000000 + sequence.n, 8, '0')),
       u.created_at, u.updated_at
FROM sequence
JOIN users u
  ON u.email = CONCAT('patient.demo.', LPAD(sequence.n, 3, '0'), '@mediturno.invalid')
WHERE NOT EXISTS (SELECT 1 FROM patients p WHERE p.user_id = u.id);

INSERT INTO citas (
    patient_id, doctor_id, specialty_id, start_at, end_at, status, reason,
    active_slot_key, created_at, updated_at, version
)
WITH RECURSIVE sequence (n) AS (
    SELECT 1
    UNION ALL
    SELECT n + 1 FROM sequence WHERE n < 500
), visit_slots AS (
    SELECT n,
           MOD(n - 1, 100) + 1 AS patient_number,
           MOD(n - 1, 20) + 1 AS doctor_number,
           MOD(MOD(n - 1, 20), 5) AS weekday_offset,
           MOD((n - 1) DIV 20, 16) AS slot_number
    FROM sequence
), appointments AS (
    SELECT n, patient_number, doctor_number,
           DATE_ADD(
               DATE_SUB(
                   DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY),
                   INTERVAL (25 - ((n - 1) DIV 20)) WEEK
               ),
               INTERVAL weekday_offset DAY
           ) AS appointment_date,
           slot_number,
           CASE WHEN MOD(n, 8) = 0 THEN 'CANCELLED' ELSE 'COMPLETED' END AS status,
           CASE MOD(n, 6)
               WHEN 0 THEN 'Control médico'
               WHEN 1 THEN 'Consulta general'
               WHEN 2 THEN 'Evaluación preventiva'
               WHEN 3 THEN 'Seguimiento de tratamiento'
               WHEN 4 THEN 'Revisión de resultados'
               ELSE 'Consulta de especialidad'
           END AS reason
    FROM visit_slots
), scheduled AS (
    SELECT n, patient_number, doctor_number, status, reason,
           DATE_ADD(appointment_date, INTERVAL (540 + slot_number * 30) MINUTE) AS start_at
    FROM appointments
)
SELECT p.id, d.id, s.id, scheduled.start_at,
       DATE_ADD(scheduled.start_at, INTERVAL 30 MINUTE),
       scheduled.status, scheduled.reason, NULL,
       DATE_SUB(scheduled.start_at, INTERVAL (1 + MOD(scheduled.n, 14)) DAY),
       CASE WHEN scheduled.status = 'COMPLETED'
            THEN DATE_ADD(scheduled.start_at, INTERVAL 30 MINUTE)
            ELSE DATE_SUB(scheduled.start_at, INTERVAL 1 DAY)
       END,
       0
FROM scheduled
JOIN users p_user
  ON p_user.email = CONCAT('patient.demo.', LPAD(scheduled.patient_number, 3, '0'), '@mediturno.invalid')
JOIN patients p ON p.user_id = p_user.id
JOIN users d_user
  ON d_user.email = CONCAT('doctor.demo.', LPAD(scheduled.doctor_number, 3, '0'), '@mediturno.invalid')
JOIN doctors d ON d.user_id = d_user.id
JOIN doctor_specialties ds ON ds.doctor_id = d.id
JOIN specialties s ON s.id = ds.specialty_id
    AND s.name = CASE MOD(scheduled.doctor_number - 1, 10)
      WHEN 0 THEN 'Cardiología'
      WHEN 1 THEN 'Medicina General'
      WHEN 2 THEN 'Pediatría'
      WHEN 3 THEN 'Dermatología'
      WHEN 4 THEN 'Ginecología'
      WHEN 5 THEN 'Traumatología'
      WHEN 6 THEN 'Neurología'
      WHEN 7 THEN 'Oftalmología'
      WHEN 8 THEN 'Endocrinología'
      ELSE 'Gastroenterología'
    END
WHERE NOT EXISTS (
    SELECT 1 FROM citas existing
    WHERE existing.doctor_id = d.id
      AND existing.start_at = scheduled.start_at
);

INSERT INTO citas (
    patient_id, doctor_id, specialty_id, start_at, end_at, status, reason,
    active_slot_key, created_at, updated_at, version
)
WITH RECURSIVE sequence (n) AS (
    SELECT 1
    UNION ALL
    SELECT n + 1 FROM sequence WHERE n < 60
), visit_slots AS (
    SELECT n,
           MOD(n - 1, 100) + 1 AS patient_number,
           MOD(n - 1, 20) + 1 AS doctor_number,
           MOD(MOD(n - 1, 20), 5) AS weekday_offset,
           MOD((n - 1) DIV 20, 16) AS slot_number,
           (n - 1) DIV 20 + 1 AS week_offset
    FROM sequence
), appointments AS (
    SELECT n, patient_number, doctor_number,
           DATE_ADD(
               DATE_ADD(
                   DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY),
                   INTERVAL week_offset WEEK
               ),
               INTERVAL weekday_offset DAY
           ) AS appointment_date,
           slot_number,
           CASE WHEN MOD(n, 2) = 0 THEN 'CONFIRMED' ELSE 'PENDING' END AS status,
           CASE MOD(n, 6)
               WHEN 0 THEN 'Control médico'
               WHEN 1 THEN 'Consulta general'
               WHEN 2 THEN 'Evaluación preventiva'
               WHEN 3 THEN 'Seguimiento de tratamiento'
               WHEN 4 THEN 'Revisión de resultados'
               ELSE 'Consulta de especialidad'
           END AS reason
    FROM visit_slots
), scheduled AS (
    SELECT n, patient_number, doctor_number, status, reason,
           DATE_ADD(appointment_date, INTERVAL (540 + slot_number * 30) MINUTE) AS start_at
    FROM appointments
)
SELECT p.id, d.id, s.id, scheduled.start_at,
       DATE_ADD(scheduled.start_at, INTERVAL 30 MINUTE),
       scheduled.status, scheduled.reason,
       CONCAT(d.id, ':', DATE_FORMAT(scheduled.start_at, '%Y-%m-%dT%H:%i')),
       DATE_SUB(CURRENT_TIMESTAMP(6), INTERVAL MOD(scheduled.n, 10) DAY),
       DATE_SUB(CURRENT_TIMESTAMP(6), INTERVAL MOD(scheduled.n, 10) DAY),
       0
FROM scheduled
JOIN users p_user
  ON p_user.email = CONCAT('patient.demo.', LPAD(scheduled.patient_number, 3, '0'), '@mediturno.invalid')
JOIN patients p ON p.user_id = p_user.id
JOIN users d_user
  ON d_user.email = CONCAT('doctor.demo.', LPAD(scheduled.doctor_number, 3, '0'), '@mediturno.invalid')
JOIN doctors d ON d.user_id = d_user.id
JOIN doctor_specialties ds ON ds.doctor_id = d.id
JOIN specialties s ON s.id = ds.specialty_id
    AND s.name = CASE MOD(scheduled.doctor_number - 1, 10)
      WHEN 0 THEN 'Cardiología'
      WHEN 1 THEN 'Medicina General'
      WHEN 2 THEN 'Pediatría'
      WHEN 3 THEN 'Dermatología'
      WHEN 4 THEN 'Ginecología'
      WHEN 5 THEN 'Traumatología'
      WHEN 6 THEN 'Neurología'
      WHEN 7 THEN 'Oftalmología'
      WHEN 8 THEN 'Endocrinología'
      ELSE 'Gastroenterología'
    END
WHERE NOT EXISTS (
    SELECT 1 FROM citas existing
    WHERE existing.doctor_id = d.id
      AND existing.start_at = scheduled.start_at
);

COMMIT;
SET SESSION time_zone = @demo_previous_time_zone;

SELECT role, COUNT(*) AS demo_accounts
FROM users
WHERE email LIKE 'admin.demo.%@mediturno.invalid'
   OR email LIKE 'doctor.demo.%@mediturno.invalid'
   OR email LIKE 'patient.demo.%@mediturno.invalid'
GROUP BY role
ORDER BY role;

SELECT status, COUNT(*) AS demo_appointments
FROM citas c
JOIN users p ON p.id = c.patient_id
WHERE p.email LIKE 'patient.demo.%@mediturno.invalid'
GROUP BY status
ORDER BY status;