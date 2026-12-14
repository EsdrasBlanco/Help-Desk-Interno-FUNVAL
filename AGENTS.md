# AGENTS.md

## NestJS & Prisma 7 Architecture

This project follows the modular architecture of `POS-E-commerce` adapted for the **Help Desk Interno (FUNVAL)** specification:
- **Framework:** NestJS 12 (`@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/swagger`)
- **ORM:** Prisma 7 (`prisma-client` generator outputting to `src/generated/prisma`, configured via `prisma7.config.ts` and `@prisma/adapter-pg`)
- **Auth & RBAC:** `@nestjs/passport` + `@nestjs/jwt` with direct `Role` enum (`ADMIN`, `AGENTE`, `EMPLEADO`) — no separate permissions/roles tables.
- **Notifications:** `@nestjs/websockets` + `@nestjs/platform-socket.io` (`socket.io`) and `nodemailer`.

## Strict Module Separation
Every domain module MUST maintain its own `Module`, `Controller`, and `Service`:
1. `src/user/` (`UserModule`, `UserController`, `UserService`)
2. `src/auth/` (`AuthModule`, `AuthController`, `AuthService`, Guards, Decorators, JWT Strategy)
3. `src/categories/` (`CategoriesModule`, `CategoriesController`, `CategoriesService`)
4. `src/tasks/` (`TasksModule`, `TasksController`, `TasksService` — Ticket lifecycle & aggregated metrics)
5. `src/comments/` (`CommentsModule`, `CommentsController`, `CommentsService`)
6. `src/notifications/` (`NotificationsModule`, `NotificationsController`, `NotificationsService`, `NotificationsGateway`)
7. `src/prisma/` (`PrismaModule`, `PrismaService`, `PrismaExceptionFilter`)
