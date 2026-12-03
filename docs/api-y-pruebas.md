# API REST y estrategia de pruebas

La especificación OpenAPI se genera desde Spring Boot y está disponible mientras
el backend está ejecutándose en `/swagger-ui/index.html` y `/v3/api-docs`. Swagger
separa las operaciones públicas de las que requieren el esquema Bearer JWT.

## Endpoints

Todas las rutas usan el prefijo `/api/v1`. Para rutas protegidas, envía
`Authorization: Bearer <token>`.

| Método y ruta | Acceso | Propósito |
| --- | --- | --- |
| `POST /auth/register` | Público si el registro está habilitado | Crea una cuenta paciente; el rol no se acepta del cliente. |
| `POST /auth/login` | Público | Valida credenciales y devuelve el JWT. |
| `GET /auth/me` | JWT | Devuelve la identidad autenticada. |
| `GET /doctors`, `GET /doctors/{id}` | Público | Lista y consulta médicos disponibles. |
| `GET /doctors/{id}/schedule?date=YYYY-MM-DD` | Público | Consulta horarios libres para una fecha. |
| `GET /doctors/me/schedule`, `PUT /doctors/me/schedule` | Médico o administrador | Consulta o reemplaza la agenda recurrente propia. |
| `GET /specialties` | Público | Lista especialidades activas. |
| `POST /specialties`, `PUT /specialties/{id}`, `DELETE /specialties/{id}` | Administrador | Crea, actualiza o desactiva una especialidad. |
| `GET /admin/specialties` | Administrador | Lista especialidades activas e inactivas. |
| `PATCH /admin/specialties/{id}/status` con `{"active":true|false}` | Administrador | Habilita o deshabilita sin borrar el historial ni sus relaciones. |
| `GET /admin/doctors`, `GET /admin/doctors/available-users` | Administrador | Consulta perfiles médicos y cuentas DOCTOR activas aún no vinculadas. |
| `POST /admin/doctors`, `PUT /admin/doctors/{id}` | Administrador | Crea o actualiza perfiles vinculados a una cuenta DOCTOR existente y una especialidad. |
| `PATCH /admin/doctors/{id}/status` | Administrador | Modifica la disponibilidad del médico. |
| `GET /admin/patients`, `GET /admin/users` | Administrador | Consulta los directorios administrativos de pacientes y cuentas. |
| `GET /patients/me`, `PUT /patients/me` | Paciente o administrador | Consulta o actualiza el perfil del paciente autenticado. |
| `GET /appointments`, `GET /appointments/{id}` | JWT; alcance según rol y propiedad | Consulta citas accesibles para el usuario. |
| `POST /appointments`, `PUT /appointments/{id}`, `PATCH /appointments/{id}/cancel` | JWT; reglas de rol y propiedad | Reserva, reprograma o cancela una cita. |
| `PATCH /appointments/{id}/status` | Médico asignado o administrador | Cambia el estado permitido de una cita. |
| `GET /statistics/dashboard?from=...&to=...` | Administrador | Obtiene indicadores del periodo. |
| `GET /statistics/appointments?groupBy=...&from=...&to=...` | Administrador | Agrupa citas por día (`day`), estado (`status`) o especialidad (`specialty`). |

El endpoint público de especialidades solo muestra las activas; los médicos cuyo
perfil apunta a una especialidad inactiva se ocultan del catálogo público hasta
que esta se habilite. Las cuentas elegibles para crear un perfil médico deben
existir con rol `DOCTOR`, estar activas y no estar vinculadas a otro perfil. No se
devuelve el hash de contraseña en los directorios de usuarios.

Las fechas de cita usan fecha/hora ISO local en `America/Lima`; MySQL las guarda
como `DATETIME`, sin desplazamiento horario. El backend obtiene el paciente desde
el JWT y rechaza con `409 Conflict` los horarios ocupados. Inhabilitar un médico
con citas pendientes o confirmadas no finalizadas también responde `409`.

## Errores

Las respuestas de error usan el objeto `ApiError`:

| Campo | Descripción |
| --- | --- |
| `timestamp` | Instante de la respuesta. |
| `status`, `error` | Código HTTP y nombre del estado. |
| `message` | Mensaje legible en español. |
| `path` | Ruta solicitada. |
| `details` | Errores por campo cuando falla la validación; vacío en otros casos. |

El manejador global convierte errores conocidos en respuestas HTTP consistentes.
El siguiente diagrama resume el tratamiento implementado; no representa un
recuento histórico de incidencias.

```mermaid
flowchart TD
    R[Solicitud HTTP] --> API[Procesamiento en seguridad y API]
    API -- Entrada inválida --> E400[400 · datos o parámetros inválidos]
    API -- Autenticación inválida --> E401[401 · autenticación requerida o inválida]
    API -- Sin permiso --> E403[403 · acción no autorizada]
    API -- Recurso inexistente --> E404[404 · recurso no encontrado]
    API -- Método no soportado --> E405[405 · método HTTP no permitido]
    API -- Conflicto de negocio --> E409[409 · horario ocupado o dato duplicado]
    API -- Procesamiento correcto --> OK[Respuesta de éxito]
    E400 --> DTO[Respuesta ApiError]
    E401 --> DTO
    E403 --> DTO
    E404 --> DTO
    E405 --> DTO
    E409 --> DTO
```

| Código | Ejemplos gestionados | Respuesta implementada |
| --- | --- | --- |
| `400` | Validación de campos, cuerpo ilegible o parámetro inválido/faltante. | `message` y, para errores de campos, `details`. |
| `401` | Credenciales inválidas o autenticación ausente/no válida. | Respuesta de autenticación con `ApiError`. |
| `403` | Rol sin permiso para una operación o registro deshabilitado. | Mensaje de acceso denegado en `ApiError`. |
| `404` | Médico, paciente u otro recurso solicitado inexistente. | Mensaje del recurso no encontrado en `ApiError`. |
| `405` | Método HTTP no soportado por la ruta. | Mensaje de método no permitido en `ApiError`. |
| `409` | Horario ocupado, transición de estado inválida o dato duplicado. | Mensaje de conflicto de negocio/datos en `ApiError`. |

La implementación de referencia es `GlobalExceptionHandler`; los errores de
autenticación y autorización de Spring Security también se serializan como
`ApiError` mediante los handlers de seguridad.

## Pruebas y controles

Las pruebas del backend usan H2 en memoria y cubren validación, autenticación JWT,
permisos por rol, registro, reglas de citas y disponibilidad de médicos. Entre
las pruebas de integración están `AuthApiIntegrationTest`,
`SecurityAuthorizationIntegrationTest`, `ClinicalApiIntegrationTest` y
`DoctorStatusIntegrationTest` y `AdminManagementIntegrationTest`.
`SecurityAuthorizationIntegrationTest` verifica
además que OpenAPI no marque rutas públicas como protegidas y sí describa rutas
que requieren JWT.

```powershell
npm ci
npm run lint
npm run build
mvn -f backend/pom.xml -B verify
```

El workflow de GitHub Actions ejecuta lint/build del frontend y `mvn verify` del
backend en cada push y pull request. Esto valida integración continua; no despliega
por sí solo a una cuenta cloud. Las instrucciones para despliegue manual están en
[`deploy/railway/README.md`](../deploy/railway/README.md) y
[`deploy/oci/README.md`](../deploy/oci/README.md).