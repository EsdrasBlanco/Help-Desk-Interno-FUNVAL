import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { CanalNotificacion } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsGateway } from './notifications.gateway.js';

export interface NotifyInput {
  destinatarioId: number;
  ticketId?: number;
  tipoEvento: string;
  mensaje: string;
}

@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly logger = new Logger(NotificationsService.name);
  private transporter: Transporter | null = null;
  private mailFrom = 'Help Desk Interno <noreply@helpdesk-funval.local>';

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
  ) { }

  async onModuleInit() {
    this.mailFrom = process.env.MAIL_FROM || this.mailFrom;
    const host = process.env.MAIL_HOST || "smtp.ethereal.email";
    const port = Number(process.env.MAIL_PORT) || 587;
    const user = process.env.MAIL_USER;
    const pass = process.env.MAIL_PASS;

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      this.logger.log(`Nodemailer configurado con SMTP (${host}:${port})`);
      return;
    }

    try {
      const account = await nodemailer.createTestAccount();
      this.transporter = nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: { user: account.user, pass: account.pass },
      });
      this.mailFrom = account.user;
      this.logger.log(
        `Nodemailer configurado con cuenta de prueba Ethereal (${account.user})`,
      );
    } catch (error) {
      this.logger.warn(
        `No se pudo inicializar Nodemailer (Ethereal): ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async notify(input: NotifyInput) {
    try {
      const notificacion = await this.prisma.notificacion.create({
        data: {
          destinatarioId: input.destinatarioId,
          ticketId: input.ticketId ?? null,
          canal: CanalNotificacion.WEBSOCKET,
          tipoEvento: input.tipoEvento,
          mensaje: input.mensaje,
        },
      });

      this.gateway.emitToUser(
        input.destinatarioId,
        'notificacion',
        notificacion,
      );
      return notificacion;
    } catch (error) {
      this.logger.error(
        `Error al enviar notificación WebSocket a usuario ${input.destinatarioId}`,
        error instanceof Error ? error.stack : String(error),
      );
      return null;
    }
  }

  async notificarCambioEstado(
    ticket: { id: number; titulo: string; solicitanteId: number },
    estadoAnterior: string,
    estadoNuevo: string,
    actorId: number,
  ) {
    if (actorId === ticket.solicitanteId) return;

    const mensaje = `El ticket #${ticket.id} ("${ticket.titulo}") cambió de ${estadoAnterior} a ${estadoNuevo}.`;
    const previewUrl = await this.sendEmailToUser(
      ticket.solicitanteId,
      ticket.id,
      'CAMBIO_ESTADO',
      `Actualización de Ticket #${ticket.id}`,
      mensaje,
    );

    await this.notify({
      destinatarioId: ticket.solicitanteId,
      ticketId: ticket.id,
      tipoEvento: 'CAMBIO_ESTADO',
      mensaje: previewUrl ? `${mensaje}\nURL de correo: ${previewUrl}` : mensaje,
    });
  }

  async notificarNuevoComentario(
    ticket: {
      id: number;
      titulo: string;
      solicitanteId: number;
      agenteAsignadoId: number | null;
    },
    comentario: { contenido: string },
    autorId: number,
  ) {
    const destinatarios = Array.from(
      new Set(
        [ticket.solicitanteId, ticket.agenteAsignadoId].filter(
          (id): id is number => id !== null && id !== autorId,
        ),
      ),
    );

    if (destinatarios.length === 0) return;

    const resumen = comentario.contenido.slice(0, 120);
    const mensaje = `Nuevo comentario en el ticket #${ticket.id} ("${ticket.titulo}"): ${resumen}`;

    await Promise.all(
      destinatarios.map(async (destinatarioId) => {
        const previewUrl = await this.sendEmailToUser(
          destinatarioId,
          ticket.id,
          'NUEVO_COMENTARIO',
          `Nuevo comentario en Ticket #${ticket.id}`,
          mensaje,
        );

        await this.notify({
          destinatarioId,
          ticketId: ticket.id,
          tipoEvento: 'NUEVO_COMENTARIO',
          mensaje: previewUrl
            ? `${mensaje}\nURL de correo: ${previewUrl}`
            : mensaje,
        });
      }),
    );
  }

  private async sendEmailToUser(
    destinatarioId: number,
    ticketId: number,
    tipoEvento: string,
    subject: string,
    text: string,
  ): Promise<string | null> {
    if (!this.transporter) return null;

    try {
      const usuario = await this.prisma.usuario.findUnique({
        where: { id: destinatarioId },
        select: { correo: true },
      });
      if (!usuario?.correo) return null;

      const info = await this.transporter.sendMail({
        from: this.mailFrom,
        to: usuario.correo,
        subject,
        text,
      });

      await this.prisma.notificacion.create({
        data: {
          destinatarioId,
          ticketId,
          canal: CanalNotificacion.EMAIL,
          tipoEvento,
          mensaje: text,
        },
      });

      const previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) {
        this.logger.log(`Vista previa de correo (Ethereal): ${previewUrl}`);
        return previewUrl;
      }
      return null;
    } catch (error) {
      this.logger.error(
        `Error al enviar correo a usuario ${destinatarioId}`,
        error instanceof Error ? error.stack : String(error),
      );
      return null;
    }
  }

  findMyNotifications(userId: number) {
    return this.prisma.notificacion.findMany({
      where: { destinatarioId: userId },
      orderBy: { enviadaEn: 'desc' },
    });
  }

  async markAsRead(id: number, userId: number) {
    const notificacion = await this.prisma.notificacion.findFirst({
      where: { id, destinatarioId: userId },
    });

    if (!notificacion) {
      throw new NotFoundException('Notificación no encontrada');
    }

    return this.prisma.notificacion.update({
      where: { id },
      data: { leida: true },
    });
  }
}
