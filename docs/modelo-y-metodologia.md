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

El DER corresponde a las migraciones Flyway `V1`–`V3`. `V4` solo carga datos
sintéticos de catálogo para facilitar una demostración; no cambia las relaciones.

```mermaid
erDiagram
    USERS ||--o| PATIENTS : "perfil de paciente"
    USERS ||--o| DOCTORS : "cuenta del médico"
    SPECIALTIES ||--o{ DOCTORS : "clasifica"
    DOCTORS ||--o{ DOCTOR_SCHEDULES : "define horarios"
    PATIENTS ||--o{ CITAS : "reserva"
    DOCTORS ||--o{ CITAS : "atiende"

    USERS {
        bigint id PK
        varchar email UK
        varchar role
        boolean active
    }
    PATIENTS {
        bigint user_id PK, FK
        varchar document_number UK
        date birth_date
        varchar phone
    }
    SPECIALTIES {
        bigint id PK
        varchar name UK
        boolean active
    }
    DOCTORS {
        bigint id PK
        bigint user_id FK, UK
        bigint specialty_id FK
        varchar license_number UK
        boolean active
    }
    DOCTOR_SCHEDULES {
        bigint id PK
        bigint doctor_id FK
        varchar day_of_week
        time start_time
        time end_time
        int slot_minutes
    }
    CITAS {
        bigint id PK
        bigint patient_id FK
        bigint doctor_id FK
        datetime start_at
        datetime end_at
        varchar status
        varchar active_slot_key UK
        bigint version
    }
```

`patients.user_id` es clave primaria y referencia a `users.id`; `doctors.user_id`
es único y también referencia a `users.id`. Así se separan los datos comunes de
cuenta de los datos propios de cada perfil. Una especialidad puede asociarse a
varios médicos; cada médico puede tener varios horarios y citas. Las claves
foráneas preservan las relaciones y las restricciones únicas protegen correo,
documento, licencia y horario activo. `citas.version` permite control optimista
de concurrencia. Las migraciones son la fuente de verdad del esquema.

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