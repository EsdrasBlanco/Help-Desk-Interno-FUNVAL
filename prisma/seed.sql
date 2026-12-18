-- Seed SQL para Help Desk Interno (FUNVAL)
-- Compatible con prisma/migrations/20261214175457_init/migration.sql
-- Contraseña de los usuarios de prueba: pass1234

TRUNCATE TABLE "notificaciones", "comentarios_ticket", "tickets", "categorias", "usuarios" RESTART IDENTITY CASCADE;

-- 1. Usuarios (IDs 1, 2, 3)
INSERT INTO "usuarios" ("nombre", "correo", "contrasena_hash", "rol", "activo", "actualizado_en") VALUES
  ('Administrador FUNVAL', 'admin@funval.org', '$2b$10$e9inp39nrb3/cLlfG0/g3eUwfM21lA3jmb7W2/W.7J5o3ZuTiDpRi', 'ADMIN', true, CURRENT_TIMESTAMP),
  ('Agente Soporte', 'agente@funval.org', '$2b$10$e9inp39nrb3/cLlfG0/g3eUwfM21lA3jmb7W2/W.7J5o3ZuTiDpRi', 'AGENTE', true, CURRENT_TIMESTAMP),
  ('Empleado Prueba', 'empleado@funval.org', '$2b$10$e9inp39nrb3/cLlfG0/g3eUwfM21lA3jmb7W2/W.7J5o3ZuTiDpRi', 'EMPLEADO', true, CURRENT_TIMESTAMP);

-- 2. Categorías (IDs 1, 2, 3)
INSERT INTO "categorias" ("nombre", "descripcion", "activa", "actualizado_en") VALUES
  ('Hardware', 'Problemas con equipos, impresoras y periféricos', true, CURRENT_TIMESTAMP),
  ('Software', 'Instalación y fallos de aplicaciones o sistema operativo', true, CURRENT_TIMESTAMP),
  ('Redes', 'Conectividad Wi-Fi, VPN y acceso a internet', true, CURRENT_TIMESTAMP);

-- 3. Tickets (IDs 1, 2)
INSERT INTO "tickets" ("titulo", "descripcion", "estado", "solicitante_id", "agente_asignado_id", "categoria_id", "actualizado_en") VALUES
  ('Impresora piso 2 sin conexión', 'Al enviar a imprimir, la impresora muestra error de red.', 'ABIERTO', 3, NULL, 1, CURRENT_TIMESTAMP),
  ('Acceso a VPN corporativa', 'No puedo conectarme a la VPN desde casa.', 'EN_PROCESO', 3, 2, 3, CURRENT_TIMESTAMP);

-- 4. Comentarios de Ticket (ID 1)
INSERT INTO "comentarios_ticket" ("contenido", "ticket_id", "autor_id", "actualizado_en") VALUES
  ('Estamos revisando tus credenciales de VPN, te confirmamos en unos minutos.', 2, 2, CURRENT_TIMESTAMP);

-- 5. Notificaciones (ID 1)
INSERT INTO "notificaciones" ("destinatario_id", "ticket_id", "canal", "tipo_evento", "mensaje", "leida") VALUES
  (3, 2, 'WEBSOCKET', 'COMENTARIO_NUEVO', 'El agente ha respondido a tu ticket #2.', false);
