# MediTurno Backend

API independiente de Spring Boot para MediTurno. El primer módulo implementa
identidad, autenticación y autorización para los roles `ADMIN`, `DOCTOR` y
`PATIENT`.

## Requisitos

- Java 25 (LTS)
- Maven 3.9+
- MySQL 8+

## Configuración local

Defina `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` y `JWT_SECRET` en el entorno antes
de iniciar la API. `JWT_SECRET` debe ser una clave Base64 que represente al
menos 256 bits. Los secretos y contraseñas reales no deben guardarse en Git.

La aplicación ejecuta migraciones Flyway y valida el esquema con Hibernate;
no crea ni modifica tablas automáticamente. Para desarrollo, cree la base
`mediturno` en MySQL y use un usuario con permisos limitados a esa base.

Desde esta carpeta:

```powershell
$env:JWT_SECRET = "<clave-base64-de-al-menos-32-bytes>"
$env:DB_PASSWORD = "<contraseña-local>"
mvn spring-boot:run
```

Para ejecutar las pruebas, que usan H2 en memoria:

```powershell
mvn test
```

## Autenticación

- `POST /api/v1/auth/register`: crea una cuenta `PATIENT` si el registro está habilitado.
- `POST /api/v1/auth/login`: valida credenciales y devuelve un JWT.
- `GET /api/v1/auth/me`: devuelve los datos de la cuenta autenticada.
- `GET /api/v1/patients/me`: devuelve el perfil del paciente autenticado.
- `PUT /api/v1/patients/me`: actualiza DNI, fecha de nacimiento y teléfono.
- `GET /api/v1/specialties`: devuelve especialidades activas con al menos un médico activo; `POST`, `PUT /{id}` y `DELETE /{id}` son exclusivos de ADMIN. Al crear, `POST` requiere `doctorIds` de uno o más médicos activos y los vincula sin quitarles sus otras especialidades. El borrado anterior es lógico; para cambiar el estado usa el endpoint reversible de administración.
- `GET /api/v1/doctors`, `GET /api/v1/doctors/{id}` y `GET /api/v1/doctors/{id}/schedule?date=YYYY-MM-DD`: catálogo, detalle y horarios disponibles.
- `GET /api/v1/doctors/me/schedule` y `PUT /api/v1/doctors/me/schedule`: consulta y reemplaza los horarios recurrentes del médico autenticado.
- `GET /api/v1/admin/doctors`: listado completo de médicos, exclusivo de ADMIN.
- `GET /api/v1/admin/doctors/available-users`: lista cuentas DOCTOR activas sin perfil médico; acepta `excludeDoctorId` para incluir la cuenta asociada al perfil que se está editando.
- `POST /api/v1/admin/doctors` y `PUT /api/v1/admin/doctors/{id}`: crea o actualiza un perfil vinculado a una cuenta DOCTOR existente, con `userId`, `specialtyIds`, `licenseNumber` y `biography`. La cuenta debe estar activa y no vinculada a otro médico. También se puede crear atómicamente la cuenta y el perfil con `POST /api/v1/admin/doctors/onboard`, enviando nombre, correo, contraseña inicial y `specialtyIds`; la contraseña se almacena con BCrypt.
- Un médico puede ofrecer varias especialidades. La cita guarda la especialidad elegida (`specialtyId`) para mantenerla en el historial y al reprogramar.
- `PATCH /api/v1/admin/doctors/{id}/status` con `{"active":true}` o `{"active":false}`: cambia la disponibilidad, exclusivo de ADMIN. Responde `409` si se intenta inhabilitar a un médico con citas pendientes o confirmadas que aún no hayan finalizado.
- `GET /api/v1/admin/specialties`: lista todas las especialidades, incluidas las inactivas.
- `PATCH /api/v1/admin/specialties/{id}/status` con `{"active":true}` o `{"active":false}`: reactiva o deshabilita una especialidad sin borrar sus relaciones ni historial; para reactivarla debe tener al menos un médico activo.
- `GET /api/v1/admin/patients` y `GET /api/v1/admin/users`: directorios de pacientes y cuentas para ADMIN; las respuestas no incluyen contraseñas ni hashes.
- `POST /api/v1/appointments`, `GET /api/v1/appointments`, `GET /{id}`, `PUT /{id}` y `PATCH /{id}/cancel`: reserva y gestión de citas con alcance según rol. La reserva lleva `specialtyId`; si el médico tiene varias especialidades, se debe elegir una.
- `PATCH /api/v1/appointments/{id}/status`: transición de estado exclusiva del médico asignado o ADMIN (`PENDING` → `CONFIRMED` → `COMPLETED`, o cancelación).
- `GET /api/v1/statistics/dashboard?from=YYYY-MM-DD&to=YYYY-MM-DD` y `GET /api/v1/statistics/appointments?groupBy=day|status|specialty&from=...&to=...`: indicadores exclusivos de ADMIN.
- El catálogo de médicos y especialidades es público. Los endpoints de gestión
  de agenda requieren `DOCTOR` (o `ADMIN`); el perfil de paciente requiere
  `PATIENT` (o `ADMIN`), y las estadísticas requieren `ADMIN`.
- Las contraseñas se almacenan con BCrypt. El hash nunca forma parte de las respuestas.

El registro se puede deshabilitar en despliegues existentes con
`AUTH_REGISTRATION_ENABLED=false`. La duración del token se configura con
`JWT_EXPIRATION_MS` (por defecto, una hora).

## Crear un administrador inicial

La aplicación no tiene una tabla separada para administradores: el rol `ADMIN`
se guarda en `users`. Para crear el primer administrador en Railway, configura
en el servicio del backend las variables `BOOTSTRAP_ADMIN_ENABLED=true`,
`BOOTSTRAP_ADMIN_FIRST_NAME`, `BOOTSTRAP_ADMIN_LAST_NAME`,
`BOOTSTRAP_ADMIN_EMAIL` y `BOOTSTRAP_ADMIN_PASSWORD`, y luego reinicia o
despliega el servicio. Usa una contraseña privada de al menos 8 caracteres;
no la pongas en Git. Al iniciar, el backend guarda el hash BCrypt en `users`.

El alta es idempotente: una cuenta ADMIN activa existente no se modifica; si
el correo ya pertenece a otro rol o a una cuenta inactiva, el arranque falla
explícitamente. Después de confirmar el alta, desactiva
`BOOTSTRAP_ADMIN_ENABLED` y elimina `BOOTSTRAP_ADMIN_PASSWORD` de las variables
del servicio.

Ejemplo de registro:

```json
{
  "firstName": "Ana",
  "lastName": "Pérez",
  "documentNumber": "12345678",
  "birthDate": "1998-05-20",
  "phone": "987654321",
  "email": "ana@example.com",
  "password": "una-clave-segura"
}
```

El registro responde `201 Created` y crea siempre el rol `PATIENT`; un campo
`role` enviado por el cliente no se utiliza. El login responde `200 OK`,
`401 Unauthorized` corresponde a credenciales inválidas y `409 Conflict` a un
correo ya registrado.

Las fechas de cita se envían como fecha/hora ISO local (`YYYY-MM-DDTHH:mm:ss`) en la zona `America/Lima`; la tabla MySQL usa `DATETIME` y no guarda desplazamiento horario. Los horarios ocupados se rechazan con `409 Conflict`; el paciente asociado se obtiene del JWT, nunca del cuerpo de la solicitud.

La documentación OpenAPI está disponible en `/swagger-ui/index.html`. CORS se configura mediante `CORS_ALLOWED_ORIGINS`, separado por comas; el valor local predeterminado permite `http://localhost:*`.

La tabla de endpoints, el formato de errores y la estrategia de pruebas están en
[`docs/api-y-pruebas.md`](../docs/api-y-pruebas.md). El objetivo, el backlog SCRUM
y el DER derivado de Flyway se documentan en
[`docs/modelo-y-metodologia.md`](../docs/modelo-y-metodologia.md).

## Esquema MySQL

Flyway crea el esquema al iniciar una base nueva: V1 crea `users`, V2 crea
`patients`, V3 crea `specialties`, `doctors`, `doctor_schedules` y `citas`, V4
agrega un catálogo sintético para demostración, y V5 permite varias
especialidades por médico y guarda la especialidad concreta de cada cita,
conservando las relaciones e historial existentes. Hibernate conserva
`ddl-auto: validate`, por lo que comprueba que las migraciones coincidan con las
entidades sin alterar el esquema. Las pruebas usan un esquema temporal H2 y no
escriben en MySQL.

La migración de catálogo contiene dos médicos y sus horarios entre semana. Para
llenar manualmente una base dedicada a demostración, ejecuta
[`scripts/seed-demo-data.sql`](./scripts/seed-demo-data.sql) con MySQL 8 y la base
`mediturno` seleccionada. El script agrega 2 administradores, 20 médicos (22
contando los dos del catálogo), 100 pacientes, 500 citas históricas y 60 citas
futuras; se puede ejecutar otra vez sin duplicar esos registros. Todas las
identidades y datos son ficticios, usan el dominio `.invalid` y hashes de
contraseña no utilizables para iniciar sesión. No lo ejecutes en producción ni
en una base con datos reales. El script se ejecuta manualmente y no se aplica
durante el arranque normal de la API.

## Crear una base local nueva

Solo para desarrollo local y una base vacía, ejecuta
[`scripts/setup-local-mysql.sql`](./scripts/setup-local-mysql.sql) en MySQL Workbench
con una cuenta administradora. Reemplaza el marcador de contraseña antes de
ejecutarlo. El script no elimina ni modifica tablas existentes; usa
`CREATE TABLE IF NOT EXISTS`.

Como el script crea todas las tablas hasta V3, configura Flyway para tomar la
versión 3 como línea base. Así se omiten las migraciones de esquema ya creadas
manualmente y se aplica V4 para sembrar el catálogo:

```powershell
$env:DB_URL = "jdbc:mysql://localhost:3306/mediturno?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
$env:DB_USERNAME = "mediturno_app"
$securePassword = Read-Host "Contraseña de MySQL" -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
    $env:DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
}
$env:SPRING_FLYWAY_BASELINE_ON_MIGRATE = "true"
$env:SPRING_FLYWAY_BASELINE_VERSION = "3"
$random = [Security.Cryptography.RandomNumberGenerator]::Create()
$jwtBytes = New-Object byte[] 32
$random.GetBytes($jwtBytes)
$random.Dispose()
$env:JWT_SECRET = [Convert]::ToBase64String($jwtBytes)
mvn spring-boot:run
```

Ejecuta estos comandos desde `backend/`. No uses esta línea base en una base
compartida o existente; conserva para ella la configuración y las migraciones
que ya tenga.
