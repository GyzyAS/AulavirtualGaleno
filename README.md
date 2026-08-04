# GALENO SIMULA

Plataforma de gestión académica y simulacros de admisión para el Colegio Claudio Galeno de Puno.

La aplicación integra administración de alumnos, estructura académica, banco de preguntas, plantillas,
simulacros, asignaciones, examen temporizado, autosave, calificación ponderada, resultados, seguimiento,
reportes y constancias PDF verificables por QR.

> Plataforma académica independiente. Los simulacros pueden tomar como referencia estructuras públicas
> de admisión, pero no constituyen exámenes ni documentos oficiales de una universidad.

## Arquitectura

```text
HTTP / EJS / JavaScript
        ↓
Rutas → Middlewares → Controladores
        ↓
Servicios de negocio
        ↓
Repositorios → Modelos Sequelize
        ↓
PostgreSQL + vistas analíticas
```

Principios aplicados:

- Aplicación Node.js ESM.
- MVC ampliado con servicios y repositorios.
- Controladores delgados.
- Transacciones para operaciones críticas.
- Identificadores enteros internos y UUID públicos.
- Snapshots de preguntas congelados en el simulacro.
- SQL literal prohibido en `src/`.
- SQL de vistas, triggers, funciones e índices aislado en `database/sql/`.
- Tiempo de examen y vigencia controlados por el servidor.
- Secuencia monotónica en autosave para rechazar peticiones antiguas.

## Tecnologías

- Node.js 24 LTS y npm 11.
- Express, EJS, Sequelize y PostgreSQL 17.
- Tailwind CSS 3.
- Lucide, Chart.js, SweetAlert2 y KaTeX servidos localmente.
- bcrypt, express-session, connect-pg-simple, Helmet, rate limiting y Zod.
- PDFKit, QRCode, ExcelJS, Multer y Sharp.
- Jest, Supertest, ESLint y Prettier.
- Docker Compose para PostgreSQL y pgAdmin.

La identidad visual utiliza el logotipo y fotografías publicados por la institución en
[galeno.edu.pe](https://galeno.edu.pe/). Los archivos se sirven optimizados y localmente desde
`public/images/brand/`; no se realizan hotlinks durante el uso de la plataforma.

## Requisitos

- Node.js `24.14.1`.
- npm 11 o superior.
- Docker Desktop con Compose, o PostgreSQL 17 instalado localmente.
- Puertos disponibles:
  - Aplicación: `3000`.
  - PostgreSQL: `5432`.
  - pgAdmin opcional: `5050`.

## Instalación

```bash
npm install
docker compose up -d postgres
npm run db:migrate
npm run db:views
npm run db:seed
npm run build
npm run dev
```

Abrir `http://localhost:3000`.

Para iniciar también pgAdmin:

```bash
docker compose up -d postgres pgadmin
```

pgAdmin queda en `http://localhost:5050`. Al registrar el servidor desde pgAdmin, utilizar:

```text
Host: postgres
Puerto: 5432
Base: galeno_simula
Usuario: galeno
Contraseña: valor de DB_PASSWORD
```

## Variables de entorno

Copiar `.env.example` como `.env` y reemplazar todos los secretos.

Las variables principales son:

| Variable | Uso |
|---|---|
| `APP_BASE_URL` | URL usada en QR y enlaces públicos |
| `APP_TIMEZONE` | Zona horaria de presentación; por defecto `America/Lima` |
| `DB_*` | Conexión PostgreSQL |
| `SESSION_SECRET` | Firma de sesiones, mínimo 32 caracteres |
| `SESSION_MAX_AGE_MINUTES` | Expiración por inactividad |
| `BCRYPT_ROUNDS` | Coste de bcrypt |
| `LOGIN_MAX_ATTEMPTS` | Intentos antes de bloqueo temporal |
| `UPLOAD_MAX_MB` | Límite de archivos |
| `CERTIFICATE_SIGNER` | Responsable mostrado en constancias |

En producción:

- Usar un secreto aleatorio de alta entropía.
- Activar TLS y `DB_SSL` cuando el proveedor lo requiera.
- Definir `TRUST_PROXY` según el proxy inverso.
- No utilizar las credenciales de demostración.
- No ejecutar los seeders de demostración.

## Base de datos

### Migraciones

```bash
npm run db:migrate
```

La migración inicial crea 32 tablas, claves foráneas, unicidad y almacenamiento de sesiones.

### SQL controlado

```bash
npm run db:views
```

Aplica, en orden:

1. Limpieza idempotente de vistas.
2. Extensiones.
3. Funciones.
4. Vistas.
5. Triggers.
6. Índices y restricciones especiales.

### Seeders

```bash
npm run db:seed
```

Incluyen:

- Cuatro roles preparados.
- Administrador y alumno demo.
- Periodo, grado y sección.
- 18 asignaturas con tema y subtema.
- 60 preguntas originales con cinco alternativas.
- Plantilla de referencia de 3000 puntos.
- Simulacro publicado y asignado.
- Umbrales configurables.
- Bases de calificación congeladas por plantilla.

### Reinicio completo de desarrollo

```bash
npm run db:reset
```

El comando elimina primero las vistas dependientes, revierte las migraciones y reconstruye migraciones,
funciones, triggers, vistas, índices y datos demo.

## Pruebas

Crear una sola vez la base aislada:

```bash
docker exec galeno-postgres createdb -U galeno galeno_simula_test
```

Después:

```bash
npm test
```

`pretest` reconstruye la base de pruebas antes de cada ejecución. La suite cubre:

- Login correcto e incorrecto.
- Roles y acceso indebido.
- Protección CSRF.
- Cálculo exacto de 3000 puntos.
- Regla de 600 puntos si todo queda en blanco.
- Inicio con 60 preguntas.
- No exposición de respuestas correctas.
- Autosave y persistencia después de recargar.
- Rechazo de una secuencia antigua.
- Finalización idempotente.
- Cierre automático por tiempo agotado.
- Gestión de periodos, grados, secciones y jerarquía curricular.
- Perfil y edición integral del alumno.
- Creación y versionado de preguntas con cinco alternativas.
- Configuración persistente de umbrales y niveles.
- Generación y verificación de constancias.
- Ausencia de SQL crudo en `src/`.

Comprobación completa:

```bash
npm run check
```

Validación de navegador real con Microsoft Edge:

```bash
npm run test:e2e
```

La matriz E2E cubre 360, 390, 768, 1024, 1280 y 1440 px, ausencia de desbordamiento horizontal, errores
de consola, navegación móvil, asistente de simulacros, estructura académica, plantillas, detalle del
simulacro y auditoría automática WCAG A/AA. Las capturas se guardan en `artifacts/screenshots/`.

## Tailwind y recursos del navegador

```bash
npm run build:css
npm run watch:css
npm run build:vendor
```

`build:vendor` copia a `public/vendor/` únicamente los recursos necesarios de Lucide, Chart.js,
SweetAlert2 y KaTeX. Esto permite una política CSP sin CDN.

## Credenciales de demostración

Solo para desarrollo:

```text
Administrador
Correo: admin@galeno.local
Contraseña: Galeno2026!

Alumno
Usuario: alumno.demo
Contraseña: Alumno2026!
```

Los alumnos creados desde el panel reciben una contraseña temporal de desarrollo basada en su DNI, que
debe comunicarse una sola vez y cambiarse al iniciar sesión. Los restablecimientos posteriores generan
una contraseña aleatoria.

## Flujo del examen

1. Se valida identidad, rol, asignación, vigencia e intentos.
2. Se crea el intento con aislamiento serializable.
3. La hora límite se calcula en el servidor.
4. Se persisten orden de preguntas y alternativas.
5. El navegador recibe snapshots sin `isCorrect`, explicación ni puntaje interno.
6. El autosave utiliza una secuencia creciente por pregunta.
7. PostgreSQL rechaza respuestas posteriores al límite.
8. La finalización bloquea el intento y calcula una sola vez.
9. Los resultados y desgloses se guardan en la misma transacción.

## Calificación

Modo ponderado predeterminado:

```text
Correcta   = 10 × ponderación
En blanco =  2 × ponderación
Incorrecta = 0 × ponderación
```

La distribución sembrada cumple:

```text
60 preguntas
Puntaje máximo: 3000
Todo en blanco: 600 puntos, equivalente a 20%
```

Las bases correcta/blanco/incorrecta proceden de la plantilla y se congelan dentro del snapshot del
intento. Los importes se almacenan con tres decimales y el porcentaje con dos.

## Regla sin SQL crudo

No se permiten consultas SQL literales en rutas, controladores, servicios, repositorios, middlewares,
EJS o JavaScript del navegador.

Se permite SQL exclusivamente en `database/sql/` para vistas, funciones, triggers, índices, extensiones y
restricciones especiales. `scripts/database/` solamente lee y ejecuta esos archivos.

La prueba `tests/security/noRawSql.test.js` inspecciona `src/` y detecta APIs de consulta directa y
sentencias SQL.

## Seguridad

La aplicación implementa sesiones PostgreSQL, regeneración de sesión al autenticar, cookies seguras en
producción, CSRF, rate limiting, bloqueo temporal, Helmet, CSP, autorización por rol, validación Zod,
UUID públicos y auditoría con redacción.

No deben registrarse ni publicarse contraseñas, hashes, tokens, secretos o datos personales completos.
Antes de desplegar se deben rotar las credenciales de demostración, habilitar HTTPS, configurar
`TRUST_PROXY`, definir backups cifrados y validar la normativa aplicable a datos de menores.

## Backups

Ejemplo de backup desde Docker:

```bash
docker exec galeno-postgres pg_dump -U galeno -Fc galeno_simula > galeno_simula.dump
```

Restauración sobre una base vacía:

```bash
docker exec -i galeno-postgres pg_restore -U galeno -d galeno_simula --clean --if-exists < galeno_simula.dump
```

Antes de restaurar producción, validar el backup en un ambiente aislado. Respaldar también
`storage/certificates/` y cualquier almacenamiento externo de imágenes.

## Despliegue

La aplicación requiere:

- HTTPS.
- Proxy inverso con cabeceras correctas.
- PostgreSQL administrado o volumen persistente.
- Volumen persistente para constancias, o adaptación a almacenamiento de objetos.
- Variables de entorno inyectadas por el proveedor.
- Migraciones y SQL aplicados como paso de release.
- Proceso Node administrado y graceful shutdown.

No existe una dependencia específica de NetBeans; el proyecto puede abrirse como proyecto Node.js común.

## Errores frecuentes

### PostgreSQL no responde

```bash
docker compose ps
docker compose logs postgres
```

Esperar a que el healthcheck indique `healthy`.

### Las vistas impiden revertir una migración

Usar `npm run db:reset`, que ejecuta la limpieza idempotente antes del `undo`.

### CSS o iconos no aparecen

```bash
npm run build
```

### El QR apunta a localhost

Configurar `APP_BASE_URL` con la URL HTTPS pública antes de emitir constancias.

## Limitaciones conocidas

- La referencia UNA 2026 debe validarse contra una fuente institucional vigente antes de uso formal.
- No se integra correo electrónico; la recuperación autónoma queda fuera del alcance operativo actual.
- Las imágenes de preguntas se optimizan a WebP y se almacenan localmente; un despliegue con varias
  instancias debe reemplazarlo por almacenamiento de objetos.
- La recuperación autónoma por correo no está habilitada hasta seleccionar un proveedor institucional.
- La analítica avanzada de distractores, comparaciones entre cohortes y alertas longitudinales requiere
  una siguiente fase de producto.
- Para producción distribuida, reemplazar el almacenamiento local de PDFs por almacenamiento de objetos.
