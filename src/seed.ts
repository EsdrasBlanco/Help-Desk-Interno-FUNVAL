import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { PrismaClient } from './generated/prisma/client.js';
import {
  CanalNotificacion,
  EstadoTicket,
  Rol,
} from './generated/prisma/enums.js';

export async function runSeed() {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      'La variable de entorno DATABASE_URL es obligatoria para ejecutar el seed',
    );
  }

  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  });
  const prisma = new PrismaClient({ adapter });

  try {
    await prisma.$connect();

    // Limpieza idempotente que funciona tanto sobre base de datos vacía como ya poblada
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "notificaciones", "comentarios_ticket", "tickets", "categorias", "usuarios" RESTART IDENTITY CASCADE',
    );

    const contrasenaHash = await bcrypt.hash('pass1234', 10);

    // 1. Usuarios de los 3 roles (ADMIN, AGENTE, EMPLEADO)
    const admin = await prisma.usuario.create({
      data: {
        nombre: 'Administrador FUNVAL',
        correo: 'admin@funval.org',
        contrasenaHash,
        rol: Rol.ADMIN,
        activo: true,
      },
    });

    const agente1 = await prisma.usuario.create({
      data: {
        nombre: 'Agente Soporte Nivel 1',
        correo: 'agente@funval.org',
        contrasenaHash,
        rol: Rol.AGENTE,
        activo: true,
      },
    });

    const agente2 = await prisma.usuario.create({
      data: {
        nombre: 'Carlos Redes (Agente)',
        correo: 'agente2@funval.org',
        contrasenaHash,
        rol: Rol.AGENTE,
        activo: true,
      },
    });

    const empleado1 = await prisma.usuario.create({
      data: {
        nombre: 'Empleado Prueba',
        correo: 'empleado@funval.org',
        contrasenaHash,
        rol: Rol.EMPLEADO,
        activo: true,
      },
    });

    const empleado2 = await prisma.usuario.create({
      data: {
        nombre: 'Ana Contabilidad',
        correo: 'empleado2@funval.org',
        contrasenaHash,
        rol: Rol.EMPLEADO,
        activo: true,
      },
    });

    // 2. Catálogo de categorías
    const catHardware = await prisma.categoria.create({
      data: {
        nombre: 'Hardware',
        descripcion: 'Problemas con equipos físicos, impresoras y periféricos',
        activa: true,
      },
    });

    const catSoftware = await prisma.categoria.create({
      data: {
        nombre: 'Software',
        descripcion:
          'Instalación, licencias y fallos de aplicaciones o sistema operativo',
        activa: true,
      },
    });

    const catRedes = await prisma.categoria.create({
      data: {
        nombre: 'Redes y Conectividad',
        descripcion: 'Conectividad Wi-Fi, VPN corporativa y acceso a internet',
        activa: true,
      },
    });

    const catAccesos = await prisma.categoria.create({
      data: {
        nombre: 'Accesos y Cuentas',
        descripcion: 'Restablecimiento de credenciales, permisos y correo',
        activa: true,
      },
    });

    const now = Date.now();
    const hace4Horas = new Date(now - 4 * 60 * 60 * 1000);
    const hace3Horas = new Date(now - 3 * 60 * 60 * 1000);
    const hace2Horas = new Date(now - 2 * 60 * 60 * 1000);
    const hace1Hora = new Date(now - 1 * 60 * 60 * 1000);
    const hace30Min = new Date(now - 30 * 60 * 1000);

    // 3. Tickets en los 4 estados posibles (ABIERTO, EN_PROCESO, RESUELTO, CERRADO)
    const ticketAbierto = await prisma.ticket.create({
      data: {
        titulo: 'Impresora del piso 2 sin conexión',
        descripcion:
          'Al enviar a imprimir documentos contables, la impresora muestra error de red.',
        estado: EstadoTicket.ABIERTO,
        solicitanteId: empleado1.id,
        categoriaId: catHardware.id,
        creadoEn: hace1Hora,
      },
    });

    const ticketEnProceso = await prisma.ticket.create({
      data: {
        titulo: 'Fallo al conectar a la VPN corporativa',
        descripcion:
          'El cliente VPN rechaza el certificado digital al intentar trabajar desde casa.',
        estado: EstadoTicket.EN_PROCESO,
        solicitanteId: empleado1.id,
        agenteAsignadoId: agente2.id,
        categoriaId: catRedes.id,
        creadoEn: hace3Horas,
      },
    });

    const ticketResuelto = await prisma.ticket.create({
      data: {
        titulo: 'Instalación de suite ofimática actualizada',
        descripcion:
          'Solicito actualización de hojas de cálculo para abrir plantillas financieras.',
        estado: EstadoTicket.RESUELTO,
        solicitanteId: empleado2.id,
        agenteAsignadoId: agente1.id,
        categoriaId: catSoftware.id,
        creadoEn: hace4Horas,
        resueltoEn: hace1Hora,
      },
    });

    const ticketCerrado = await prisma.ticket.create({
      data: {
        titulo: 'Desbloqueo de correo institucional',
        descripcion:
          'Mi cuenta quedó bloqueada tras cambiar la contraseña en el móvil.',
        estado: EstadoTicket.CERRADO,
        solicitanteId: empleado2.id,
        agenteAsignadoId: agente1.id,
        categoriaId: catAccesos.id,
        creadoEn: hace4Horas,
        resueltoEn: hace2Horas,
        cerradoEn: hace30Min,
      },
    });

    // 4. Historial de comentarios cronológicos en los tickets
    await prisma.comentarioTicket.createMany({
      data: [
        {
          ticketId: ticketAbierto.id,
          autorId: empleado1.id,
          contenido:
            'Adjunto dato adicional: la luz naranja de red parpadea continuamente.',
          creadoEn: hace30Min,
        },
        {
          ticketId: ticketEnProceso.id,
          autorId: agente2.id,
          contenido:
            'Hola, estamos regenerando tu perfil de certificado VPN en el firewall.',
          creadoEn: hace2Horas,
        },
        {
          ticketId: ticketEnProceso.id,
          autorId: empleado1.id,
          contenido:
            'Gracias Carlos, quedo atento para volver a probar el acceso.',
          creadoEn: hace1Hora,
        },
        {
          ticketId: ticketResuelto.id,
          autorId: agente1.id,
          contenido:
            'Se instaló y activó la versión corporativa mediante asistencia remota.',
          creadoEn: hace2Horas,
        },
        {
          ticketId: ticketCerrado.id,
          autorId: admin.id,
          contenido:
            'Ticket asignado a soporte de nivel 1 para desbloqueo inmediato.',
          creadoEn: hace3Horas,
        },
        {
          ticketId: ticketCerrado.id,
          autorId: agente1.id,
          contenido:
            'Cuenta desbloqueada y sincronización móvil verificada con la usuaria.',
          creadoEn: hace2Horas,
        },
      ],
    });

    // 5. Notificaciones iniciales de demostración
    await prisma.notificacion.createMany({
      data: [
        {
          destinatarioId: empleado1.id,
          ticketId: ticketEnProceso.id,
          canal: CanalNotificacion.WEBSOCKET,
          tipoEvento: 'CAMBIO_ESTADO',
          mensaje: `El ticket #${ticketEnProceso.id} ("${ticketEnProceso.titulo}") cambió de ABIERTO a EN_PROCESO.`,
          leida: false,
        },
        {
          destinatarioId: empleado1.id,
          ticketId: ticketEnProceso.id,
          canal: CanalNotificacion.WEBSOCKET,
          tipoEvento: 'NUEVO_COMENTARIO',
          mensaje: `Nuevo comentario en el ticket #${ticketEnProceso.id}: Hola, estamos regenerando tu perfil de certificado VPN...`,
          leida: false,
        },
        {
          destinatarioId: empleado2.id,
          ticketId: ticketResuelto.id,
          canal: CanalNotificacion.EMAIL,
          tipoEvento: 'CAMBIO_ESTADO',
          mensaje: `El ticket #${ticketResuelto.id} ("${ticketResuelto.titulo}") cambió de EN_PROCESO a RESUELTO.`,
          leida: true,
        },
      ],
    });
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] !== undefined &&
  /seed\.(ts|js)$/i.test(process.argv[1]);

if (isDirectExecution) {
  runSeed().catch((error) => {
    process.stderr.write(
      `Error ejecutando seed: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(1);
  });
}
