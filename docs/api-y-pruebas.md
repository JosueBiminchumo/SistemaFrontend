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
| `GET /admin/doctors`, `PATCH /admin/doctors/{id}/status` | Administrador | Consulta médicos y modifica su disponibilidad. |
| `GET /patients/me`, `PUT /patients/me` | Paciente o administrador | Consulta o actualiza el perfil del paciente autenticado. |
| `GET /appointments`, `GET /appointments/{id}` | JWT; alcance según rol y propiedad | Consulta citas accesibles para el usuario. |
| `POST /appointments`, `PUT /appointments/{id}`, `PATCH /appointments/{id}/cancel` | JWT; reglas de rol y propiedad | Reserva, reprograma o cancela una cita. |
| `PATCH /appointments/{id}/status` | Médico asignado o administrador | Cambia el estado permitido de una cita. |
| `GET /statistics/dashboard?from=...&to=...` | Administrador | Obtiene indicadores del periodo. |
| `GET /statistics/appointments?groupBy=...&from=...&to=...` | Administrador | Agrupa citas por día (`day`), estado (`status`) o especialidad (`specialty`). |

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

Los códigos más comunes son `400` (entrada inválida), `401` (falta o falla la
autenticación), `403` (sin permiso), `404` (recurso no encontrado) y `409`
(conflicto de negocio o dato duplicado). El manejador global de excepciones del
backend es la referencia para el detalle de cada ruta.

## Pruebas y controles

Las pruebas del backend usan H2 en memoria y cubren validación, autenticación JWT,
permisos por rol, registro, reglas de citas y disponibilidad de médicos. Entre
las pruebas de integración están `AuthApiIntegrationTest`,
`SecurityAuthorizationIntegrationTest`, `ClinicalApiIntegrationTest` y
`DoctorStatusIntegrationTest`. `SecurityAuthorizationIntegrationTest` verifica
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