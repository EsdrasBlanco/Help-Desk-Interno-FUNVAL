-- Seed SQL para Help Desk Interno (FUNVAL)
-- Compatible con prisma/migrations/20261214175457_init/migration.sql
-- Contraseña de todos los usuarios de prueba: pass1234

TRUNCATE TABLE "notificaciones", "comentarios_ticket", "tickets", "categorias", "usuarios" RESTART IDENTITY CASCADE;

-- 1. Usuarios de los tres roles (IDs 1..5)
INSERT INTO "usuarios" ("nombre", "correo", "contrasena_hash", "rol", "activo", "actualizado_en") VALUES
  ('Administrador FUNVAL', 'admin@funval.org', '$2b$10$e9inp39nrb3/cLlfG0/g3eUwfM21lA3jmb7W2/W.7J5o3ZuTiDpRi', 'ADMIN', true, CURRENT_TIMESTAMP),
  ('Agente Soporte Nivel 1', 'agente@funval.org', '$2b$10$e9inp39nrb3/cLlfG0/g3eUwfM21lA3jmb7W2/W.7J5o3ZuTiDpRi', 'AGENTE', true, CURRENT_TIMESTAMP),
  ('Carlos Redes (Agente)', 'agente2@funval.org', '$2b$10$e9inp39nrb3/cLlfG0/g3eUwfM21lA3jmb7W2/W.7J5o3ZuTiDpRi', 'AGENTE', true, CURRENT_TIMESTAMP),
  ('Empleado Prueba', 'empleado@funval.org', '$2b$10$e9inp39nrb3/cLlfG0/g3eUwfM21lA3jmb7W2/W.7J5o3ZuTiDpRi', 'EMPLEADO', true, CURRENT_TIMESTAMP),
  ('Ana Contabilidad', 'empleado2@funval.org', '$2b$10$e9inp39nrb3/cLlfG0/g3eUwfM21lA3jmb7W2/W.7J5o3ZuTiDpRi', 'EMPLEADO', true, CURRENT_TIMESTAMP);

-- 2. Categorías (IDs 1..4)
INSERT INTO "categorias" ("nombre", "descripcion", "activa", "actualizado_en") VALUES
  ('Hardware', 'Problemas con equipos físicos, impresoras y periféricos', true, CURRENT_TIMESTAMP),
  ('Software', 'Instalación, licencias y fallos de aplicaciones o sistema operativo', true, CURRENT_TIMESTAMP),
  ('Redes y Conectividad', 'Conectividad Wi-Fi, VPN corporativa y acceso a internet', true, CURRENT_TIMESTAMP),
  ('Accesos y Cuentas', 'Restablecimiento de credenciales, permisos y correo', true, CURRENT_TIMESTAMP);

-- 3. Tickets en los 4 estados (ABIERTO, EN_PROCESO, RESUELTO, CERRADO)
INSERT INTO "tickets" ("titulo", "descripcion", "estado", "solicitante_id", "agente_asignado_id", "categoria_id", "resuelto_en", "cerrado_en", "creado_en", "actualizado_en") VALUES
  ('Impresora del piso 2 sin conexión', 'Al enviar a imprimir documentos contables, la impresora muestra error de red.', 'ABIERTO', 4, NULL, 1, NULL, NULL, CURRENT_TIMESTAMP - INTERVAL '1 hour', CURRENT_TIMESTAMP),
  ('Fallo al conectar a la VPN corporativa', 'El cliente VPN rechaza el certificado digital al intentar trabajar desde casa.', 'EN_PROCESO', 4, 3, 3, NULL, NULL, CURRENT_TIMESTAMP - INTERVAL '3 hours', CURRENT_TIMESTAMP),
  ('Instalación de suite ofimática actualizada', 'Solicito actualización de hojas de cálculo para abrir plantillas financieras.', 'RESUELTO', 5, 2, 2, CURRENT_TIMESTAMP - INTERVAL '1 hour', NULL, CURRENT_TIMESTAMP - INTERVAL '4 hours', CURRENT_TIMESTAMP),
  ('Desbloqueo de correo institucional', 'Mi cuenta quedó bloqueada tras cambiar la contraseña en el móvil.', 'CERRADO', 5, 2, 4, CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP - INTERVAL '30 minutes', CURRENT_TIMESTAMP - INTERVAL '4 hours', CURRENT_TIMESTAMP);

-- 4. Comentarios de Ticket
INSERT INTO "comentarios_ticket" ("contenido", "ticket_id", "autor_id", "creado_en", "actualizado_en") VALUES
  ('Adjunto dato adicional: la luz naranja de red parpadea continuamente.', 1, 4, CURRENT_TIMESTAMP - INTERVAL '30 minutes', CURRENT_TIMESTAMP),
  ('Hola, estamos regenerando tu perfil de certificado VPN en el firewall.', 2, 3, CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP),
  ('Gracias Carlos, quedo atento para volver a probar el acceso.', 2, 4, CURRENT_TIMESTAMP - INTERVAL '1 hour', CURRENT_TIMESTAMP),
  ('Se instaló y activó la versión corporativa mediante asistencia remota.', 3, 2, CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP),
  ('Ticket asignado a soporte de nivel 1 para desbloqueo inmediato.', 4, 1, CURRENT_TIMESTAMP - INTERVAL '3 hours', CURRENT_TIMESTAMP),
  ('Cuenta desbloqueada y sincronización móvil verificada con la usuaria.', 4, 2, CURRENT_TIMESTAMP - INTERVAL '2 hours', CURRENT_TIMESTAMP);

-- 5. Notificaciones
INSERT INTO "notificaciones" ("destinatario_id", "ticket_id", "canal", "tipo_evento", "mensaje", "leida") VALUES
  (4, 2, 'WEBSOCKET', 'CAMBIO_ESTADO', 'El ticket #2 ("Fallo al conectar a la VPN corporativa") cambió de ABIERTO a EN_PROCESO.', false),
  (4, 2, 'WEBSOCKET', 'NUEVO_COMENTARIO', 'Nuevo comentario en el ticket #2: Hola, estamos regenerando tu perfil de certificado VPN...', false),
  (5, 3, 'EMAIL', 'CAMBIO_ESTADO', 'El ticket #3 ("Instalación de suite ofimática actualizada") cambió de EN_PROCESO a RESUELTO.', true);
