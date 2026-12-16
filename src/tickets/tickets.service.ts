import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { EstadoTicket, Rol } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AssignTicketDto } from './dto/assign-ticket.dto.js';
import { CreateTicketDto } from './dto/create-ticket.dto.js';
import { UpdateTicketStatusDto } from './dto/update-ticket-status.dto.js';

const TICKET_INCLUDE = {
  categoria: true,
  solicitante: {
    omit: { contrasenaHash: true },
  },
  agenteAsignado: {
    omit: { contrasenaHash: true },
  },
} as const;

const ALLOWED_STATUS_TRANSITIONS: Record<EstadoTicket, EstadoTicket[]> = {
  [EstadoTicket.ABIERTO]: [EstadoTicket.EN_PROCESO, EstadoTicket.CERRADO],
  [EstadoTicket.EN_PROCESO]: [EstadoTicket.RESUELTO, EstadoTicket.CERRADO],
  [EstadoTicket.RESUELTO]: [EstadoTicket.CERRADO, EstadoTicket.EN_PROCESO],
  [EstadoTicket.CERRADO]: [],
};

const ticketSelect = {
  id: true,
  titulo: true,
  descripcion: true,
  estado: true,
  resueltoEn: true,
  cerradoEn: true,
  creadoEn: true,
  actualizadoEn: true,
  categoria: {
    select: { id: true, nombre: true },
  },
  solicitante: {
    select: { id: true, nombre: true, correo: true },
  },
  agenteAsignado: {
    select: { id: true, nombre: true, correo: true },
  },
} satisfies Prisma.TicketSelect;

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) { }

  async create(solicitanteId: number, dto: CreateTicketDto) {
    const categoria = await this.prisma.categoria.findFirst({
      where: { id: dto.categoriaId, activa: true },
    });

    if (!categoria) {
      throw new NotFoundException(
        'La categoría especificada no existe o no está activa',
      );
    }

    return this.prisma.ticket.create({
      data: {
        titulo: dto.titulo.trim(),
        descripcion: dto.descripcion.trim(),
        estado: EstadoTicket.ABIERTO,
        solicitanteId,
        categoriaId: dto.categoriaId,
      },
      include: TICKET_INCLUDE,
    });
  }

  getTickets(user: AuthenticatedUser) {
    const where: Prisma.TicketWhereInput =
      user.rol === Rol.EMPLEADO ? { solicitanteId: user.id } : {};

    return this.prisma.ticket.findMany({
      where,
      include: TICKET_INCLUDE,
      orderBy: { creadoEn: 'desc' },
    });
  }

  findAll() {
    return this.prisma.ticket.findMany({
      include: TICKET_INCLUDE,
      orderBy: { creadoEn: 'desc' },
    });
  }

  async findOne(id: number, user: AuthenticatedUser) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      include: TICKET_INCLUDE,
    });

    if (!ticket) {
      throw new NotFoundException(`El ticket con ID ${id} no existe`);
    }

    if (user.rol === Rol.EMPLEADO && ticket.solicitanteId !== user.id) {
      throw new ForbiddenException(
        'No tienes permisos para consultar un ticket que no creaste',
      );
    }

    return ticket;
  }

  async updateStatus(id: number, dto: UpdateTicketStatusDto) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
    });

    if (!ticket) {
      throw new NotFoundException(`El ticket con ID ${id} no existe`);
    }

    if (ticket.estado === dto.estado) {
      throw new BadRequestException(
        `El ticket ya se encuentra en el estado ${dto.estado}`,
      );
    }

    const allowedNextStates = ALLOWED_STATUS_TRANSITIONS[ticket.estado];
    if (!allowedNextStates.includes(dto.estado)) {
      if (ticket.estado === EstadoTicket.CERRADO) {
        throw new BadRequestException(
          'No está permitido reabrir o modificar el estado de un ticket CERRADO',
        );
      }

      throw new BadRequestException(
        `Transición de estado no permitida: no se puede pasar de ${ticket.estado} a ${dto.estado}. Transiciones válidas: ${allowedNextStates.join(', ')}`,
      );
    }

    const now = new Date();
    const data: Prisma.TicketUpdateInput = {
      estado: dto.estado,
    };

    if (dto.estado === EstadoTicket.RESUELTO) {
      data.resueltoEn = now;
    } else if (
      ticket.estado === EstadoTicket.RESUELTO &&
      dto.estado === EstadoTicket.EN_PROCESO
    ) {
      data.resueltoEn = null;
    } else if (dto.estado === EstadoTicket.CERRADO) {
      data.cerradoEn = now;
    }

    return this.prisma.ticket.update({
      where: { id },
      data,
      include: TICKET_INCLUDE,
    });
  }

  async assignAgent(
    id: number,
    dto: AssignTicketDto,
    actor: AuthenticatedUser,
  ) {
    if (actor.rol === Rol.AGENTE && dto.agenteId !== actor.id) {
      throw new ForbiddenException(
        'Un agente solo puede auto-asignarse un ticket a sí mismo; la asignación a otros agentes requiere rol ADMIN',
      );
    }

    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
    });

    if (!ticket) {
      throw new NotFoundException(`El ticket con ID ${id} no existe`);
    }

    if (ticket.estado === EstadoTicket.CERRADO) {
      throw new BadRequestException(
        'No se puede asignar un agente a un ticket que ya está CERRADO',
      );
    }

    const agente = await this.prisma.usuario.findUnique({
      where: { id: dto.agenteId },
    });

    if (!agente || !agente.activo) {
      throw new NotFoundException(
        'El usuario especificado para la asignación no existe o se encuentra inactivo',
      );
    }

    if (agente.rol !== Rol.AGENTE) {
      throw new BadRequestException(
        'El ticket solo puede asignarse a un usuario con rol AGENTE',
      );
    }

    return this.prisma.ticket.update({
      where: { id },
      data: {
        agenteAsignadoId: agente.id,
      },
      include: TICKET_INCLUDE,
    });
  }

  async findMisTickets(id: number, estado?: EstadoTicket) {
    return await this.prisma.ticket.findMany({
      where: {
        solicitanteId: id,
        ...(estado !== undefined && { estado }),
      },
      select: ticketSelect,
    })
  }
}
