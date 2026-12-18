# Help Desk Interno API — FUNVAL

API RESTful Backend construida con **NestJS 12**, **Prisma ORM 7** y **PostgreSQL** para la gestión interna de incidencias técnicas y requerimientos organizacionales. Incluye autenticación **JWT**, control de acceso basado en roles directos (**`ADMIN`**, **`AGENTE`**, **`EMPLEADO`**), ciclo de vida completo de tickets, historial de comentarios, métricas agrupadas listas para graficar, notificaciones duales (**WebSockets con Socket.io** + **Correo con Nodemailer/Ethereal**), manejo global unificado de errores y documentación interactiva con **Swagger (OpenAPI)**.

---

## Diagrama Entidad-Relación (3FN — Sin tablas de permisos ni roles)

```mermaid
erDiagram
    usuarios ||--o{ tickets : "solicita (solicitante_id)"
    usuarios ||--o{ tickets : "atiende (agente_asignado_id)"
    usuarios ||--o{ comentarios_ticket : "escribe (autor_id)"
    usuarios ||--o{ notificaciones : "recibe (destinatario_id)"
    categorias ||--o{ tickets : "clasifica (categoria_id)"
    tickets ||--o{ comentarios_ticket : "registra (ticket_id)"
    tickets ||--o{ notificaciones : "genera (ticket_id)"

    usuarios {
        int id PK "NN (autoincrement)"
        varchar_120 nombre "NN"
        varchar_160 correo UK "NN"
        varchar_255 contrasena_hash "NN (omitido en toda respuesta)"
        enum rol "rol (ADMIN | AGENTE | EMPLEADO) NN"
        boolean activo "NN"
        timestamp creado_en "NN"
        timestamp actualizado_en "NN"
    }

    categorias {
        int id PK "NN (autoincrement)"
        varchar_100 nombre UK "NN"
        varchar_255 descripcion "Nullable"
        boolean activa "NN"
        timestamp creado_en "NN"
        timestamp actualizado_en "NN"
    }

    tickets {
        int id PK "NN (autoincrement)"
        varchar_180 titulo "NN"
        text descripcion "NN"
        enum estado "estado_ticket (ABIERTO | EN_PROCESO | RESUELTO | CERRADO) NN"
        int solicitante_id FK "NN -> usuarios.id"
        int agente_asignado_id FK "Nullable -> usuarios.id"
        int categoria_id FK "NN -> categorias.id"
        timestamp resuelto_en "Nullable"
        timestamp cerrado_en "Nullable"
        timestamp creado_en "NN"
        timestamp actualizado_en "NN"
    }

    comentarios_ticket {
        int id PK "NN (autoincrement)"
        text contenido "NN"
        int ticket_id FK "NN -> tickets.id"
        int autor_id FK "NN -> usuarios.id"
        timestamp creado_en "NN"
        timestamp actualizado_en "NN"
    }

    notificaciones {
        int id PK "NN (autoincrement)"
        int destinatario_id FK "NN -> usuarios.id"
        int ticket_id FK "Nullable -> tickets.id"
        enum canal "canal_notificacion (WEBSOCKET | EMAIL) NN"
        varchar_60 tipo_evento "NN"
        text mensaje "NN"
        boolean leida "NN"
        timestamp enviada_en "NN"
    }
```

---

## Arquitectura Modular (`src/`)

Cada entidad del dominio mantiene su propio `Module`, `Controller` y `Service`:

```text
src/
├── auth/            # Autenticación JWT + Passport Local, registro, login, perfil y Guards (@Roles, RolesGuard, JwtAuthGuard)
├── users/           # Administración de personal interno (ADMIN/AGENTE), filtros por rol y soft-delete/restore
├── categories/      # Catálogo administrable por ADMIN/AGENTE y de solo lectura (activas) para EMPLEADO
├── tickets/         # Ciclo de vida de tickets, visibilidad en servidor, filtros/paginación, comentarios y métricas (/tickets/metrics)
├── comments/        # Módulo de comentarios desacoplado
├── notifications/   # Notificaciones en tiempo real (Socket.io Gateway) + correo (Nodemailer/Ethereal) + bandeja persistida
├── prisma/          # Servicio global Prisma 7 (@prisma/adapter-pg), GlobalExceptionFilter y PrismaExceptionFilter
└── seed.ts          # Seed idempotente de demostración (usuarios de los 3 roles, categorías, tickets en 4 estados y comentarios)
```

---

## Decisiones de Negocio Acordadas por el Equipo

### 1. Roles Directos y Alta de Usuarios
- **Sin tablas de permisos/roles:** El campo `rol` vive directamente en `usuarios` (`ADMIN`, `AGENTE`, `EMPLEADO`) y es evaluado por `RolesGuard`.
- **Registro público (`POST /auth/register`):** Siempre crea cuentas con rol `EMPLEADO`. Ningún empleado puede auto-asignarse un rol interno (`ValidationPipe` con `whitelist` y `forbidNonWhitelisted` rechaza campos adicionales).
- **Creación de personal interno (`POST /users`):** Exclusivo para `ADMIN`, quien puede dar de alta cuentas `ADMIN` o `AGENTE`.
- **Protección de datos sensibles:** Todas las contraseñas se almacenan con `bcryptjs` (`contrasena_hash`) y se excluyen con `omit: { contrasenaHash: true }` o `select` explícito en todos los endpoints.

### 2. Catálogo de Categorías (`/categorias`)
- **Lectura:** Cualquier usuario autenticado puede consultar `GET /categorias` y `GET /categorias/:id` (`EMPLEADO` visualiza únicamente categorías activas; `ADMIN` y `AGENTE` visualizan activas e inactivas).
- **Escritura y eliminación lógica:** Solo `ADMIN` y `AGENTE` pueden crear, editar o desactivar categorías (`DELETE /categorias/:id` marca `activa = false` y la FK en PostgreSQL tiene `onDelete: Restrict`, garantizando que ningún ticket quede apuntando a una categoría inexistente).

### 3. Visibilidad, Ciclo de Vida y Asignación de Tickets (`/tickets`)
- **Visibilidad aplicada en servidor:**
  - `EMPLEADO`: `GET /tickets` filtra obligatoriamente por `solicitanteId = req.user.id` usando el token JWT (imposible evadirlo por URL). `GET /tickets/:id` sobre tickets ajenos responde `403 Forbidden`.
  - `ADMIN` y `AGENTE`: Pueden listar y consultar cualquier ticket del sistema con su `categoria`, `solicitante` y `agenteAsignado`.
- **Máquina de estados (`PATCH /tickets/:id/status`, exclusivo `ADMIN` y `AGENTE`):**
  - `ABIERTO` ➔ `EN_PROCESO` | `CERRADO`
  - `EN_PROCESO` ➔ `RESUELTO` (registra `resuelto_en`) | `CERRADO` (registra `cerrado_en`)
  - `RESUELTO` ➔ `CERRADO` (registra `cerrado_en`) | `EN_PROCESO`
  - **Transiciones rechazadas (`400 Bad Request`):** Un ticket `CERRADO` no puede reabrirse; tampoco se permite saltar de `ABIERTO` a `RESUELTO` ni regresar a `ABIERTO`. Permite adjuntar un `comentario` opcional en el mismo paso.
- **Asignación de responsable (`PATCH /tickets/:id/assign`):**
  - Solo se puede asignar a un usuario existente, activo y con rol `AGENTE` (y el ticket no debe estar `CERRADO`).
  - `ADMIN` puede asignar el ticket a cualquier `AGENTE`; un `AGENTE` solo puede tomar un ticket para sí mismo (`agenteId === req.user.id`).

### 4. Historial de Comentarios (`/tickets/:ticketId/comments`)
- El autor (`req.user.id`) y la fecha (`creado_en`) se registran automáticamente en el servidor.
- Se devuelven en orden cronológico (`ASC`) y aplican exactamente la misma regla de visibilidad del ticket padre (`EMPLEADO` no puede leer ni comentar tickets ajenos).

---

## Métricas del Help Desk (`GET /tickets/metrics`)

- **Acceso:** Exclusivo para `ADMIN` y `AGENTE` (`EMPLEADO` recibe `403 Forbidden`).
- **Agrupación en Base de Datos:** Resuelta con `prisma.ticket.groupBy` sobre PostgreSQL. Todos los estados y todas las categorías aparecen siempre en la respuesta (con `0` cuando aún no tienen tickets) para que un frontend grafique directamente sin perder barras.

```json
{
  "resumenGeneral": {
    "totalTickets": 4,
    "ticketsResueltos": 2,
    "promedioResolucionMs": 11700000,
    "promedioResolucionMinutos": 195,
    "promedioResolucionHoras": 3.25
  },
  "porEstado": [
    { "estado": "ABIERTO", "total": 1 },
    { "estado": "EN_PROCESO", "total": 1 },
    { "estado": "RESUELTO", "total": 1 },
    { "estado": "CERRADO", "total": 1 }
  ],
  "porCategoria": [
    {
      "categoriaId": 4,
      "nombre": "Accesos y Cuentas",
      "activa": true,
      "totalTickets": 1,
      "ticketsResueltos": 1,
      "promedioResolucionMs": 7200000,
      "promedioResolucionMinutos": 120,
      "promedioResolucionHoras": 2,
      "promedioRespuestaMs": 3600000,
      "promedioRespuestaMinutos": 60
    }
  ]
}
```

---

## Notificaciones (WebSockets + Correo Electrónico)

El equipo implementó **ambos canales de forma integrada y tolerante a fallos** en `NotificationsModule`:
1. **WebSockets en tiempo real (`Socket.io`):** Namespace `/notifications` (`ws://localhost:3000/notifications` enviando `auth.userId` o `?userId=<id>`). Cada usuario recibe eventos `notificacion` únicamente en su sala privada `user:<id>`.
2. **Correo electrónico (`Nodemailer`):** Usa las credenciales SMTP de `.env` (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS`) o genera automáticamente una cuenta de pruebas en **Ethereal** al iniciar, adjuntando la URL de vista previa del correo.
3. **Persistencia y resiliencia:** Cada cambio de estado y cada nuevo comentario notifica únicamente a los involucrados (solicitante / agente asignado, excluyendo a quien ejecutó la acción), guarda el historial en `GET /notifications/mis-notificaciones` (`PATCH /notifications/:id/leer`), y captura cualquier fallo de red/SMTP para **nunca interrumpir ni revertir** la operación principal del ticket.

---

## Estructura Unificada de Errores y Mejoras de Valor Agregado (Viernes)

### Formato Único de Error (`GlobalExceptionFilter`)
Todos los errores de la API (validaciones `400`, autenticación `401`, permisos `403`, recursos `404`, conflictos `409` y errores de Prisma/servidor) devuelven **exactamente la misma estructura JSON**, sin exponer stack traces ni detalles internos de SQL/Prisma:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "No está permitido reabrir o modificar el estado de un ticket CERRADO",
  "path": "/tickets/4/status",
  "timestamp": "2026-12-18T18:00:00.000Z"
}
```

### Mejoras No Solicitadas Implementadas (Bonus)
1. **Filtro Global de Excepciones (`GlobalExceptionFilter` + `PrismaExceptionFilter`):** Estandariza el 100% de errores HTTP y de ORM ocultando trazas internas.
2. **Swagger Interactivo Mejorado (`/api/docs`):** Documentación completa de DTOs, respuestas, autenticación Bearer persistente y un **banner superior en vivo** que decodifica el JWT activo mostrando Rol, ID y Correo conectado.
3. **Filtros Avanzados y Paginación Opcional en Tickets (`GET /tickets` y `GET /tickets/all`):** Soporta filtrado combinado en servidor por `estado`, `categoriaId`, `agenteAsignadoId`, búsqueda de texto `search` (título/descripción) y paginación opcional (`page`, `limit` devolviendo `{ data, meta: { total, page, limit, totalPages } }`) manteniendo compatibilidad total cuando no se envían parámetros.
4. **Métricas Extendidas con SLA:** Además de conteos por estado y categoría con ceros, calcula tiempos promedio de primera respuesta de soporte y de resolución (en ms, minutos y horas).

---

## Cómo Levantar el Proyecto desde Cero

### 1. Instalar dependencias
```bash
pnpm install
```

### 2. Configurar variables de entorno (`.env`)
Copia `.env.example` a `.env` y ajusta la conexión a tu base PostgreSQL vacía:
```bash
cp .env.example .env
```

Variables requeridas/soportadas en `.env`:
| Variable | Descripción |
| :--- | :--- |
| `DATABASE_URL` | Cadena de conexión PostgreSQL (`postgresql://usuario:clave@localhost:5432/help_desk_interno?schema=public`) |
| `JWT_SECRET` | Clave secreta para firmar tokens JWT |
| `JWT_EXPIRES_IN` | Tiempo de expiración del token (ej. `8h` o `1d`) |
| `PORT` | Puerto HTTP de la API (por defecto `3000`) |
| `MAIL_HOST` / `MAIL_PORT` / `MAIL_USER` / `MAIL_PASS` / `MAIL_FROM` | *(Opcionales)* Credenciales SMTP; si se dejan vacías se autoconfigura **Ethereal** para pruebas |

### 3. Generar cliente Prisma 7, aplicar migraciones y cargar el Seed de prueba
```bash
pnpm prisma:generate
pnpm prisma:migrate:deploy
pnpm db:seed
```

### Credenciales Cargadas por el Seed (`pnpm db:seed`)
Contraseña común para todas las cuentas de prueba: **`pass1234`**

| Rol | Correo | Uso en la Demo |
| :--- | :--- | :--- |
| **`ADMIN`** | `admin@funval.org` | Gestión de usuarios/categorías, asignación de agentes y métricas |
| **`AGENTE`** | `agente@funval.org` | Atención de tickets, cambios de estado, comentarios y métricas |
| **`AGENTE`** | `agente2@funval.org` | Segundo agente con tickets de Redes asignados |
| **`EMPLEADO`** | `empleado@funval.org` | Creación y seguimiento exclusivo de sus propios tickets |
| **`EMPLEADO`** | `empleado2@funval.org` | Segundo empleado para comprobar aislamiento de visibilidad (`403`) |

*(El seed también crea 4 categorías activas, 4 tickets distribuidos en `ABIERTO`, `EN_PROCESO`, `RESUELTO` y `CERRADO`, 6 comentarios cronológicos y notificaciones iniciales).*

### 4. Iniciar el servidor
```bash
pnpm start:dev
```
- **Health Check:** `http://localhost:3000/health`
- **Documentación Interactiva Swagger:** `http://localhost:3000/api/docs`
- **WebSocket Gateway:** `ws://localhost:3000/notifications`

---

## Guion Rápido para la Demo de Punta a Punta (Viernes)

1. **Empleado reporta:** Inicia sesión en `POST /auth/login` con `empleado@funval.org` (`pass1234`), autoriza el token en Swagger y crea un ticket en `POST /tickets` (nace en `ABIERTO`). Verifica que al pedir un ticket de `empleado2` (`GET /tickets/3`) recibe `403 Forbidden` con el formato estándar de error.
2. **Admin asigna:** Inicia sesión con `admin@funval.org` (`pass1234`) y asigna el nuevo ticket a `agente@funval.org` mediante `PATCH /tickets/:id/assign` (`{ "agenteId": 2 }`).
3. **Agente atiende y comenta:** Inicia sesión con `agente@funval.org` (`pass1234`), pasa el ticket a `EN_PROCESO` en `PATCH /tickets/:id/status` y registra seguimiento en `POST /tickets/:ticketId/comments`, luego márcalo como `RESUELTO`.
4. **Notificación recibida:** Con el token de `empleado@funval.org` consulta `GET /notifications/mis-notificaciones` (o escucha el evento `notificacion` en `ws://localhost:3000/notifications?userId=4`) y abre la URL de vista previa de **Ethereal** incluida en el mensaje.
5. **Métricas actualizadas:** Con el token de `admin@funval.org` o `agente@funval.org`, consulta `GET /tickets/metrics` para mostrar los totales actualizados por estado, por categoría y los tiempos promedio.

---

## Flujo de Trabajo Git del Equipo

- **Rama principal estable:** `main` (todo cambio ingresa mediante Pull Request revisado por otro integrante del equipo).
- **Ramas por funcionalidad:** `feature/<modulo-o-historia>`, `refactor/<descripcion>`, `fix/<descripcion>`, `docs/<descripcion>`.
- **Commits descriptivos:** Siguiendo Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`).
