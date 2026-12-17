import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.service.js';
import { Rol } from '../generated/prisma/enums.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';

const COMMENT_INCLUDE = {
  autor: {
    select: {
      id: true,
      nombre: true,
      rol: true,
    },
  },
} as const;

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private async ensureCanAccessTicket(
    ticketId: number,
    user: AuthenticatedUser,
  ) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      select: {
        id: true,
        titulo: true,
        solicitanteId: true,
        agenteAsignadoId: true,
      },
    });

    if (!ticket) {
      throw new NotFoundException(`El ticket con ID ${ticketId} no existe`);
    }

    if (user.rol === Rol.EMPLEADO && ticket.solicitanteId !== user.id) {
      throw new ForbiddenException(
        'No tienes permisos para interactuar con comentarios de un ticket que no es tuyo',
      );
    }

    return ticket;
  }

  async create(
    ticketId: number,
    dto: CreateCommentDto,
    user: AuthenticatedUser,
  ) {
    const ticket = await this.ensureCanAccessTicket(ticketId, user);

    const comentario = await this.prisma.comentarioTicket.create({
      data: {
        contenido: dto.contenido.trim(),
        ticketId,
        autorId: user.id,
      },
      include: COMMENT_INCLUDE,
    });

    await this.notificationsService.notificarNuevoComentario(
      ticket,
      comentario,
      user.id,
    );

    return comentario;
  }

  async findByTicket(ticketId: number, user: AuthenticatedUser) {
    await this.ensureCanAccessTicket(ticketId, user);

    return this.prisma.comentarioTicket.findMany({
      where: { ticketId },
      include: COMMENT_INCLUDE,
      orderBy: { creadoEn: 'asc' },
    });
  }
}