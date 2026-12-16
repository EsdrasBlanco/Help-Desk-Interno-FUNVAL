import { Injectable, NotFoundException } from '@nestjs/common';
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
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
  ) {}

  async notify(input: NotifyInput) {
    const notificacion = await this.prisma.notificacion.create({
      data: {
        destinatarioId: input.destinatarioId,
        ticketId: input.ticketId ?? null,
        canal: CanalNotificacion.WEBSOCKET,
        tipoEvento: input.tipoEvento,
        mensaje: input.mensaje,
      },
    });

    this.gateway.emitToUser(input.destinatarioId, 'notificacion', notificacion);
    return notificacion;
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
