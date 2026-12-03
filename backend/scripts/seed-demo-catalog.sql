-- Synthetic catalog data for a class/demo environment.
-- These doctor accounts have an unknown random BCrypt password and are not login accounts.

SET @demo_password_hash = '$2a$10$MMflg/17jPK5cTxphMBWG.TCH1k6og3XyYRWX6oIhg79oCA7uDHQK';

INSERT INTO users (
    first_name, last_name, email, password_hash, role, active, created_at, updated_at
)
SELECT
    'Lucía', 'Médica Demo', 'demo.cardio@mediturno.invalid', @demo_password_hash,
    'DOCTOR', TRUE, CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6)
WHERE NOT EXISTS (
    SELECT 1 FROM users WHERE email = 'demo.cardio@mediturno.invalid'
);

INSERT INTO users (
    first_name, last_name, email, password_hash, role, active, created_at, updated_at
)
SELECT
    'Marco', 'Médico Demo', 'demo.general@mediturno.invalid', @demo_password_hash,
    'DOCTOR', TRUE, CURRENT_TIMESTAMP(6), CURRENT_TIMESTAMP(6)
WHERE NOT EXISTS (
    SELECT 1 FROM users WHERE email = 'demo.general@mediturno.invalid'
);

INSERT INTO specialties (name, description, active, created_at)
SELECT 'Cardiología', 'Especialidad de demostración', TRUE, CURRENT_TIMESTAMP(6)
WHERE NOT EXISTS (
    SELECT 1 FROM specialties WHERE name = 'Cardiología'
);

INSERT INTO specialties (name, description, active, created_at)
SELECT 'Medicina General', 'Especialidad de demostración', TRUE, CURRENT_TIMESTAMP(6)
WHERE NOT EXISTS (
    SELECT 1 FROM specialties WHERE name = 'Medicina General'
);

INSERT INTO doctors (user_id, license_number, biography, active)
SELECT u.id, 'CMP-DEMO-001', 'Médica de demostración', TRUE
FROM users u
WHERE u.email = 'demo.cardio@mediturno.invalid'
  AND NOT EXISTS (
      SELECT 1 FROM doctors WHERE user_id = u.id OR license_number = 'CMP-DEMO-001'
  );

INSERT INTO doctors (user_id, license_number, biography, active)
SELECT u.id, 'CMP-DEMO-002', 'Médico de demostración', TRUE
FROM users u
WHERE u.email = 'demo.general@mediturno.invalid'
  AND NOT EXISTS (
      SELECT 1 FROM doctors WHERE user_id = u.id OR license_number = 'CMP-DEMO-002'
  );

INSERT INTO doctor_specialties (doctor_id, specialty_id)
SELECT d.id, s.id
FROM doctors d
JOIN users u ON u.id = d.user_id
JOIN specialties s ON s.name = CASE u.email
    WHEN 'demo.cardio@mediturno.invalid' THEN 'Cardiología'
    WHEN 'demo.general@mediturno.invalid' THEN 'Medicina General'
END
WHERE u.email IN ('demo.cardio@mediturno.invalid', 'demo.general@mediturno.invalid')
  AND NOT EXISTS (
      SELECT 1 FROM doctor_specialties ds
      WHERE ds.doctor_id = d.id AND ds.specialty_id = s.id
  );

INSERT INTO doctor_schedules (
    doctor_id, day_of_week, start_time, end_time, slot_minutes, active
)
SELECT d.id, days.day_of_week, '08:00:00', '17:00:00', 30, TRUE
FROM doctors d
CROSS JOIN (
    SELECT 'MONDAY' AS day_of_week
    UNION ALL SELECT 'TUESDAY'
    UNION ALL SELECT 'WEDNESDAY'
    UNION ALL SELECT 'THURSDAY'
    UNION ALL SELECT 'FRIDAY'
) days
WHERE d.license_number IN ('CMP-DEMO-001', 'CMP-DEMO-002')
  AND NOT EXISTS (
      SELECT 1
      FROM doctor_schedules existing
      WHERE existing.doctor_id = d.id
        AND existing.day_of_week = days.day_of_week
        AND existing.start_time = '08:00:00'
        AND existing.end_time = '17:00:00'
  );
