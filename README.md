# Help Desk Interno API — FUNVAL

API RESTful Backend construida con **NestJS 12**, **Prisma ORM 7** y **PostgreSQL** para la gestión interna de tickets de soporte técnico y requerimientos organizacionales.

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
        uuid id PK "NN"
        varchar_120 nombre "NN"
        varchar_160 correo UK "NN"
        varchar_255 contrasena_hash "NN"
        enum rol "rol (ADMIN | AGENTE | EMPLEADO) NN"
        boolean activo "NN"
        timestamp creado_en "NN"
        timestamp actualizado_en "NN"
    }

    categorias {
        uuid id PK "NN"
        varchar_100 nombre UK "NN"
        varchar_255 descripcion "Nullable"
        boolean activa "NN"
        timestamp creado_en "NN"
        timestamp actualizado_en "NN"
    }

    tickets {
        uuid id PK "NN"
        varchar_180 titulo "NN"
        text descripcion "NN"
        enum estado "estado_ticket (ABIERTO | EN_PROCESO | RESUELTO | CERRADO) NN"
        uuid solicitante_id FK "NN -> usuarios.id"
        uuid agente_asignado_id FK "Nullable -> usuarios.id"
        uuid categoria_id FK "NN -> categorias.id"
        timestamp resuelto_en "Nullable"
        timestamp cerrado_en "Nullable"
        timestamp creado_en "NN"
        timestamp actualizado_en "NN"
    }

    comentarios_ticket {
        uuid id PK "NN"
        text contenido "NN"
        uuid ticket_id FK "NN -> tickets.id"
        uuid autor_id FK "NN -> usuarios.id"
        timestamp creado_en "NN"
        timestamp actualizado_en "NN"
    }

    notificaciones {
        uuid id PK "NN"
        uuid destinatario_id FK "NN -> usuarios.id"
        uuid ticket_id FK "Nullable -> tickets.id"
        enum canal "canal_notificacion (WEBSOCKET | EMAIL) NN"
        varchar_60 tipo_evento "NN"
        text mensaje "NN"
        boolean leida "NN"
        timestamp enviada_en "NN"
    }
```

### Diccionario de Tablas y Relaciones Acordadas
- **`usuarios`**: Identidad única por `correo`, contraseña cifrada en `contrasena_hash` y rol directo en `rol` (`ADMIN`, `AGENTE`, `EMPLEADO`) sin tablas auxiliares de permisos.
- **`categorias`**: Catálogo único por `nombre`, con bandera `activa` y `descripcion` opcional.
- **`tickets`**: Incidencias o requerimientos con `estado` (`estado_ticket`), vinculados obligatoriamente a un `solicitante_id` (`usuarios`), una `categoria_id` (`categorias`) y opcionalmente a un `agente_asignado_id` (`usuarios`). Registra marcas de tiempo `resuelto_en` y `cerrado_en`.
- **`comentarios_ticket`**: Historial de conversación asociado a `ticket_id` (`tickets`) y `autor_id` (`usuarios`) con auditoría automática de fechas (`creado_en`, `actualizado_en`).
- **`notificaciones`**: Registro de avisos enviados a `destinatario_id` (`usuarios`) y opcionalmente ligados a `ticket_id` (`tickets`), indicando `canal` (`canal_notificacion`), `tipo_evento`, `mensaje`, estado `leida` y fecha `enviada_en`.

---

## Reglas de Negocio del Módulo de Tickets (Miércoles)

### 1. Visibilidad por Rol (Aplicada en el Servidor)
- **`EMPLEADO`**: En `GET /tickets` únicamente recibe los tickets cuyo `solicitanteId` coincide con su ID en el JWT (`req.user.id`), sin depender de parámetros en la URL. Si consulta `GET /tickets/:id` sobre un ticket ajeno, el servidor rechaza con `403 Forbidden`.
- **`ADMIN` y `AGENTE`**: En `GET /tickets` (y `GET /tickets/all`) reciben todos los tickets del sistema y pueden consultar cualquier ticket por su ID (`GET /tickets/:id`). Cada ticket incluye siempre su `categoria`, `solicitante` y `agenteAsignado` (sin exponer `contrasenaHash`).

### 2. Ciclo de Vida y Transiciones de Estado (`PATCH /tickets/:id/status`)
- **Estados posibles:** `ABIERTO`, `EN_PROCESO`, `RESUELTO`, `CERRADO`.
- **¿Quién puede cambiar el estado?** Únicamente personal interno con rol **`ADMIN`** o **`AGENTE`**.
- **Transiciones permitidas:**
  - `ABIERTO` ➔ `EN_PROCESO` o `CERRADO`
  - `EN_PROCESO` ➔ `RESUELTO` o `CERRADO`
  - `RESUELTO` ➔ `CERRADO` o `EN_PROCESO` (si requiere atención adicional antes del cierre definitivo)
- **Transiciones NO permitidas (rechazadas con `400 Bad Request`):**
  - **Un ticket `CERRADO` es final y NO se puede reabrir** ni cambiar a ningún otro estado.
  - Pasar directamente de `ABIERTO` a `RESUELTO` sin haber estado `EN_PROCESO`.
  - Regresar un ticket `EN_PROCESO` o `RESUELTO` a `ABIERTO`, o enviar el mismo estado actual.

### 3. Asignación de Agentes (`PATCH /tickets/:id/assign`)
- **¿A quién se puede asignar?** Exclusivamente a un usuario existente, activo y con rol **`AGENTE`**. Si el usuario no existe o está inactivo devuelve `404 Not Found`; si su rol es `EMPLEADO` o `ADMIN` devuelve `400 Bad Request`. Tampoco se permite asignar tickets en estado `CERRADO`.
- **¿Quién puede asignar tickets?**
  - **`ADMIN`**: Puede asignar o reasignar un ticket a cualquier usuario con rol `AGENTE`.
  - **`AGENTE`**: Solo puede **tomar un ticket para sí mismo** (`agenteId === req.user.id`); si intenta asignarlo a otro agente recibe `403 Forbidden`.
  - **`EMPLEADO`**: No tiene permiso para asignar tickets (`403 Forbidden`).

---

## Arquitectura Modular (`src/`)

Cada módulo mantiene estrictamente su propio `Module`, `Controller` y `Service`:

```text
src/
├── auth/            # Autenticación JWT, registro (US-03), login y Guards de rol
├── user/            # Gestión e identidad de usuarios (tabla usuarios)
├── categories/      # Catálogo de categorías de soporte (tabla categorias)
├── tasks/           # Ciclo de vida de tickets y métricas agrupadas (tabla tickets)
├── comments/        # Historial de comentarios por ticket (tabla comentarios_ticket)
├── notifications/   # Notificaciones por WebSockets / Correo (tabla notificaciones)
└── prisma/          # Servicio global de Prisma 7 (@prisma/adapter-pg) y PrismaExceptionFilter
```

---

## Reparto del Backlog y Plan Semanal (SCRUM)

| Día | Módulo / Entregable | Responsable | Estado |
| :--- | :--- | :--- | :--- |
| **Lunes** | Setup repositorio, Modelo de datos Prisma y Migración inicial | *Equipo SCRUM (Trello)* | En progreso |
| **Lunes** | Módulos `user` y `auth` (`US-03` Registro, Login JWT y Perfil) | *Equipo SCRUM (Trello)* | En progreso |
| **Martes** | Guards de Roles (`ADMIN`, `AGENTE`, `EMPLEADO`) y CRUD `categories` | *Equipo SCRUM (Trello)* | Pendiente |
| **Miércoles** | Ciclo de vida de `tasks`, visibilidad por rol e historial `comments` | *Equipo SCRUM (Trello)* | Pendiente |
| **Jueves** | Endpoint de métricas agrupadas y módulo `notifications` | *Equipo SCRUM (Trello)* | Pendiente |
| **Viernes** | Seed de datos demo, pulido final, validaciones y entrega | Todo el equipo | Pendiente |

---

## Flujo de Trabajo Git & Convenciones del Equipo

1. **Rama principal estable:** `main` (ningún cambio entra directo; todo pasa por Pull Request revisado por otro integrante).
2. **Convención de ramas por funcionalidad:**
   - `feature/<historia-o-modulo>` (ej. `feature/dependencias`, `feature/us-03-registro`, `feature/auth-jwt`, `feature/categories-crud`)
   - `fix/<modulo>-<descripcion>`
   - `chore/<descripcion>` o `docs/<descripcion>`
3. **Convención de mensajes de commit (Conventional Commits):**
   - `feat: implementa registro de usuarios US-03 con hash de contrasena`
   - `fix: corrige validacion de correo duplicado`
   - `docs: actualiza diagrama ER conforme al modelo del equipo`
   - `chore: configuracion inicial del repositorio NestJS y Prisma`

---

## Configuración Local

1. **Instalar dependencias:**
   ```bash
   pnpm install
   ```

2. **Configurar variables de entorno:**
   Copia `.env.example` a `.env` y configura tu cadena de conexión a PostgreSQL:
   ```bash
   cp .env.example .env
   ```

3. **Generar cliente Prisma 7 y aplicar migraciones:**
   ```bash
   pnpm prisma:generate
   pnpm prisma:migrate:dev --name init_help_desk
   ```

4. **Iniciar servidor en modo desarrollo:**
   ```bash
   pnpm start:dev
   ```
   - **Health Check:** `http://localhost:3000/health`
   - **Swagger UI:** `http://localhost:3000/api/docs`

<<<<<<< HEAD

## Módulo de Notificaciones (WebSockets con Socket.io)

El equipo eligió **WebSockets (`Socket.io` con `@nestjs/websockets` y `@nestjs/platform-socket.io`)** combinado con persistencia en PostgreSQL (`notificaciones`) porque:
1. Permite entregar avisos en **tiempo real** (sin polling) cuando ocurre un evento en tickets o comentarios.
2. Cada usuario conectado se une a su sala privada (`user:<id>`) en el namespace `/notifications`.
3. Todas las notificaciones quedan guardadas en la base de datos para consultarlas luego desde `GET /notifications/mis-notificaciones` y marcarlas como leídas en `PATCH /notifications/:id/leer`.

### Uso desde otros módulos (Inyección de Dependencias)
Importa `NotificationsModule` en el módulo que necesite notificar e inyecta `NotificationsService`:

```ts
await this.notificationsService.notify({
  destinatarioId: ticket.solicitanteId,
  ticketId: ticket.id,
  tipoEvento: 'TICKET_ACTUALIZADO',
  mensaje: 'Tu ticket cambió de estado.',
});
```
=======
## Métricas del Help Desk (`GET /tickets/metrics`)

- **Acceso:** Exclusivo para roles `ADMIN` y `AGENTE` (usuarios con rol `EMPLEADO` reciben `403 Forbidden`).
- **Comportamiento:** Los estados y categorías sin tickets se incluyen con valor `0` para facilitar la renderización de gráficos en frontend. Los tiempos promedio se entregan en milisegundos (`Ms`), minutos (`Minutos`) y horas (`Horas`) cuando aplica.

### Ejemplo de Respuesta JSON

```json
{
  "resumenGeneral": {
    "totalTickets": 24,
    "ticketsResueltos": 10,
    "promedioResolucionMs": 7200000,
    "promedioResolucionMinutos": 120,
    "promedioResolucionHoras": 2
  },
  "porEstado": [
    { "estado": "ABIERTO", "total": 6 },
    { "estado": "EN_PROCESO", "total": 5 },
    { "estado": "RESUELTO", "total": 8 },
    { "estado": "CERRADO", "total": 5 }
  ],
  "porCategoria": [
    {
      "categoriaId": 1,
      "nombre": "Soporte Técnico",
      "activa": true,
      "totalTickets": 12,
      "ticketsResueltos": 6,
      "promedioResolucionMs": 5400000,
      "promedioResolucionMinutos": 90,
      "promedioResolucionHoras": 1.5,
      "promedioRespuestaMs": 900000,
      "promedioRespuestaMinutos": 15
    }
  ]
}
>>>>>>> fce01df (feat(tickets): agregar endpoint de metricas y tiempos promedio)
