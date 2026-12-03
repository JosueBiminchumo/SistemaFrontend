# Objetivos, metodología y modelo de datos

## Objetivo general

Centralizar en una sola plataforma la consulta de profesionales y la gestión
organizada de citas médicas, con validación de horarios y seguimiento de la atención.

## Objetivos específicos

- Autenticar a pacientes, médicos y administradores según su rol.
- Publicar el directorio de médicos y especialidades disponibles.
- Consultar los horarios de atención de cada médico.
- Reservar citas médicas.
- Reprogramar citas médicas existentes.
- Cancelar citas médicas existentes.
- Validar la disponibilidad para evitar reservas simultáneas del mismo horario.
- Permitir a los médicos gestionar sus agendas.
- Permitir a los administradores gestionar la disponibilidad de médicos.
- Proporcionar indicadores de citas a los administradores.
- Versionar el esquema de datos mediante migraciones.
- Verificar el comportamiento mediante pruebas automatizadas.

## Backlog de producto

El siguiente backlog resume capacidades que existen en el repositorio. Los
criterios de aceptación describen el comportamiento esperado; no representan
fechas, estimaciones ni una cronología histórica de sprints.

| Prioridad | Historia / capacidad | Criterio de aceptación | Evidencia en el proyecto |
| --- | --- | --- | --- |
| Alta | Acceso por roles | El registro crea pacientes; las rutas privadas requieren JWT y respetan permisos. | Backend de autenticación y pruebas de seguridad. |
| Alta | Búsqueda y agenda | Se consultan médicos, especialidades y horarios disponibles. | API de médicos y especialidades; interfaz pública y de paciente. |
| Alta | Gestión de citas | Se reservan, reprograman y cancelan citas; se rechazan cruces de horario. | API de citas y `ClinicalApiIntegrationTest`. |
| Alta | Disponibilidad médica | Administración puede habilitar o inhabilitar médicos; se bloquea la inhabilitación con citas vigentes. | `docs/doctor-status.md` y `DoctorStatusIntegrationTest`. |
| Media | Administración e indicadores | Administración mantiene especialidades y consulta estadísticas por periodo. | API de especialidades y estadísticas; panel de administración. |
| Media | Calidad y publicación | Los cambios pasan lint, compilación y pruebas; existen instrucciones de despliegue. | `.github/workflows/ci.yml` y guías de Railway/OCI. |

## Flujo de trabajo SCRUM

Este diagrama presenta un flujo de trabajo propuesto para planificar y revisar
el backlog. Para acreditar sprints realmente ejecutados, el equipo debe adjuntar
sus fechas, responsables, decisiones y resultados de Jira/actas; no se inventan
esos datos en esta documentación.

```mermaid
flowchart LR
    PB[Backlog de producto priorizado] --> SP[Planificación del Sprint]
    SP --> SB[Backlog del Sprint y objetivo]
    SB --> DEV[Desarrollo y revisión de código]
    DEV --> QA[Pruebas y criterios de aceptación]
    QA --> REVIEW[Revisión del incremento]
    REVIEW --> RETRO[Retrospectiva]
    RETRO --> PB
```

## Modelo entidad-relación

El DER representa el esquema final después de las migraciones Flyway `V1`–`V5`.
`V4` agrega datos sintéticos de catálogo y no modifica las relaciones; `V5`
normaliza la relación entre médicos y especialidades y añade la especialidad a
cada cita.

<!-- mermaid-checked: every attribute is `<type> <name> [<key>] ["<description>"]` with at most one of PK/FK/UK, no \n in descriptions, no {} in descriptions, every relationship label is double-quoted -->
```mermaid
erDiagram
    USERS ||--o| PATIENTS : "perfil de paciente"
    USERS ||--o| DOCTORS : "cuenta del médico"
    DOCTORS }o--o{ SPECIALTIES : "ofrece"
    DOCTORS ||--o{ DOCTOR_SCHEDULES : "define horarios"
    PATIENTS ||--o{ CITAS : "reserva"
    DOCTORS ||--o{ CITAS : "atiende"
    SPECIALTIES ||--o{ CITAS : "se selecciona para"

    USERS {
        bigint id PK
        varchar first_name
        varchar last_name
        varchar email UK
        varchar password_hash
        varchar role
        boolean active
        timestamp created_at
        timestamp updated_at
    }
    PATIENTS {
        bigint user_id PK "FK a USERS"
        varchar document_number UK
        date birth_date
        varchar phone
        timestamp created_at
        timestamp updated_at
    }
    SPECIALTIES {
        bigint id PK
        varchar name UK
        varchar description
        boolean active
        timestamp created_at
    }
    DOCTORS {
        bigint id PK
        bigint user_id FK "unique"
        varchar license_number UK
        varchar biography
        boolean active
    }
    DOCTOR_SCHEDULES {
        bigint id PK
        bigint doctor_id FK
        varchar day_of_week
        time start_time
        time end_time
        int slot_minutes
        boolean active
    }
    CITAS {
        bigint id PK
        bigint patient_id FK
        bigint doctor_id FK
        bigint specialty_id FK
        datetime start_at
        datetime end_at
        varchar status
        varchar reason
        varchar active_slot_key UK
        datetime created_at
        datetime updated_at
        bigint version
    }
```

`patients.user_id` es clave primaria y foránea a `users.id`; `doctors.user_id`
es una clave foránea única a `users.id`. La relación muchos-a-muchos entre
médicos y especialidades se almacena en `doctor_specialties`, cuya clave primaria
compuesta está formada por `doctor_id` y `specialty_id`; en el DER se representa
como relación directa para facilitar su lectura. Cada cita referencia al
paciente, al médico y a la especialidad elegida. Las restricciones únicas
protegen correo, documento, licencia y horario activo. `citas.version` permite
control optimista de concurrencia. Las migraciones son la fuente de verdad del
esquema.

## Validación reproducible

Desde la raíz del proyecto:

```powershell
npm ci
npm run lint
npm run build
mvn -f backend/pom.xml -B verify
```

El backend ejecuta las pruebas con H2 en memoria; no se requiere una base MySQL
para validar el build local.