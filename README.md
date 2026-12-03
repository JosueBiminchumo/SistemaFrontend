# MediTurno - Sistema web para la gestión de citas médicas

## Resumen
MediTurno es una aplicación web orientada a consultorios y centros médicos pequeños que centralizará la información de pacientes, médicos, especialidades, horarios y citas en una sola plataforma. El propósito central es reducir los cruces de horarios y mejorar la organización del proceso de reserva y seguimiento de citas médicas.

## Tecnologías y herramientas

* **Frontend:** React
* **Backend:** Java con Spring Boot
* **Base de datos:** MySQL
* **Gestión y control de versiones:** Git, GitHub y Jira

## Roles de usuario

El sistema cuenta con accesos diferenciados para tres tipos de usuarios:

* **Paciente:** Consulta médicos y horarios; reserva, cancela o reprograma citas; revisa su historial.
* **Médico:** Administra su disponibilidad, consulta su agenda y actualiza el estado de las citas.
* **Administrador:** Gestiona especialidades y citas; consulta indicadores del sistema.

Los registros de médicos, pacientes, horarios y citas que muestra el frontend se
consultan o actualizan mediante la API del backend y se persisten en MySQL.
`localStorage` conserva únicamente la sesión autenticada; ya no se usa como
almacén de datos de negocio ni como fuente de cuentas de demostración.

## Backend

El servicio Java/Spring Boot está en [`backend/`](./backend/README.md). Allí se
documentan los requisitos locales, las variables de entorno y las rutas iniciales
de autenticación.

## Desarrollo del frontend

El frontend usa el proxy de Vite para enviar las solicitudes `/api` al backend.
Por defecto, el destino es `http://localhost:8080`. Si ejecutas el frontend
localmente y la API está desplegada en Railway, crea `.env.local` en la raíz y
configura `API_PROXY_TARGET` con el dominio **público** del servicio backend
(por ejemplo, `https://<dominio-publico-del-backend>`). No agregues `/api/v1` al
destino. Reinicia Vite después de cambiar esta variable.

La URL privada de Railway solo es accesible entre servicios desplegados en
Railway; no sirve como destino desde tu computadora. El servicio backend también
debe tener `CORS_ALLOWED_ORIGINS` configurado para el origen del frontend cuando
se acceda directamente desde el navegador.

## Objetivos y calidad

El objetivo del proyecto es centralizar la consulta de profesionales y la gestión
de citas, respetando los permisos de pacientes, médicos y administradores. El
[backlog, flujo SCRUM y DER](./docs/modelo-y-metodologia.md) describen el alcance
y el esquema implementado a partir de las migraciones. La
[guía de API y pruebas](./docs/api-y-pruebas.md) resume rutas, permisos y
verificaciones reproducibles.

GitHub Actions ejecuta lint y build del frontend, además de las pruebas del
backend, en cada push y pull request. La configuración no realiza despliegues;
las guías para publicar están en [`deploy/railway/`](./deploy/railway/README.md)
y [`deploy/oci/`](./deploy/oci/README.md).

## Estado de médicos

El administrador puede habilitar o inhabilitar médicos desde `/admin/medicos`.
El cambio se guarda en la API y se bloquea si el médico tiene citas pendientes
o confirmadas que aún no han finalizado. Consulta el
[contrato y la preparación para integrar](./docs/doctor-status.md).
