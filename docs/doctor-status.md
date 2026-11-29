# Estado de los médicos

El panel `/admin/medicos` consulta los médicos registrados en la API y guarda
los cambios en MySQL. No crea cuentas, médicos, horarios ni citas. Requiere
una sesión de administrador existente.

## Contrato

- `GET /api/v1/admin/doctors`: lista todos los médicos, incluidos los inhabilitados.
- `PATCH /api/v1/admin/doctors/{id}/status` con `{"active":false}` o
  `{"active":true}`: cambia la disponibilidad y devuelve el médico actualizado.
- Sin sesión responde `401`; un rol distinto de `ADMIN` recibe `403`.
- Un médico inexistente responde `404`; un cuerpo sin `active` válido responde `400`.
- Inhabilitar con citas `PENDING` o `CONFIRMED` que todavía no hayan finalizado
  responde `409` y conserva el estado. Hay que reprogramar o cancelar esas citas.
- Los médicos inhabilitados dejan de aparecer en el catálogo público y no
  admiten nuevas reservas. La habilitación no cambia la contraseña ni el rol.

El campo `doctors.active` ya existe en V3. Esta función no necesita una
migración nueva ni modifica las migraciones publicadas. El historial heredado
incluye un catálogo sintético en V4; en una base nueva revisa ese catálogo y
sus estados antes de abrir reservas. No se eliminan registros ni citas existentes.

## Configuración y verificación

El backend usa la configuración normal de `backend/src/main/resources/application.yml`:
`DB_URL` (JDBC MySQL), `DB_USERNAME`, `DB_PASSWORD` y `JWT_SECRET`. Configúralas
en el entorno o en el gestor de secretos del servidor. La cuenta administradora
se crea con el procedimiento de `backend/README.md`, sin credenciales por defecto.

El frontend usa `/api/v1` en el mismo origen. Si frontend y backend se publican
en orígenes diferentes, define `VITE_API_URL` al compilar y configura
`CORS_ALLOWED_ORIGINS` en el backend. Las variables `VITE_*` son públicas;
no deben contener contraseñas ni claves JWT. Los archivos `.env` privados
quedan excluidos de Git y de los contextos Docker.

Para arrancar aquí con MySQL, define las cuatro variables del backend y ejecuta
`./scripts/start-local.ps1`. El script escucha solo en loopback, no carga perfiles
de demostración y no inserta datos. Las migraciones normales de Flyway sí se
ejecutan, igual que al desplegar; usa una base local destinada al proyecto.

Antes de integrar:

```powershell
npm ci
npm run lint
npm run build
cd backend
mvn verify
```

Despliega backend y frontend juntos: el panel necesita las nuevas rutas de la API.
El JAR normal no incluye las clases, la configuración ni las dependencias de pruebas.
Valida en el entorno de destino el cambio de estado, su persistencia al recargar,
el bloqueo por citas y los permisos. Esta preparación no publica ni despliega cambios.
