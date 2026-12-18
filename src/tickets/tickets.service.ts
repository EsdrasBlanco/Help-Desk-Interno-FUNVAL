import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { EstadoTicket, Rol } from '../generated/prisma/enums.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AssignTicketDto } from './dto/assign-ticket.dto.js';
import { CreateTicketDto } from './dto/create-ticket.dto.js';
import { FilterTicketsDto } from './dto/filter-tickets.dto.js';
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

@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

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

  private buildWhereClause(
    filters?: FilterTicketsDto,
    solicitanteIdLock?: number,
  ): Prisma.TicketWhereInput {
    const where: Prisma.TicketWhereInput = {};

    if (filters?.estado) {
      where.estado = filters.estado;
    }

    if (filters?.categoriaId !== undefined) {
      where.categoriaId = filters.categoriaId;
    }

    if (filters?.agenteAsignadoId !== undefined) {
      where.agenteAsignadoId = filters.agenteAsignadoId;
    }

    if (filters?.search?.trim()) {
      const term = filters.search.trim();
      where.OR = [
        { titulo: { contains: term, mode: 'insensitive' } },
        { descripcion: { contains: term, mode: 'insensitive' } },
      ];
    }

    if (solicitanteIdLock !== undefined) {
      where.solicitanteId = solicitanteIdLock;
    }

    return where;
  }

  private async executeTicketListQuery(
    where: Prisma.TicketWhereInput,
    filters?: FilterTicketsDto,
  ) {
    const hasPagination =
      filters?.page !== undefined || filters?.limit !== undefined;

    if (!hasPagination) {
      return this.prisma.ticket.findMany({
        where,
        include: TICKET_INCLUDE,
        orderBy: { creadoEn: 'desc' },
      });
    }

    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 10;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.ticket.findMany({
        where,
        include: TICKET_INCLUDE,
        orderBy: { creadoEn: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.ticket.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  getTickets(user: AuthenticatedUser, filters?: FilterTicketsDto) {
    const solicitanteLock = user.rol === Rol.EMPLEADO ? user.id : undefined;
    const where = this.buildWhereClause(filters, solicitanteLock);
    return this.executeTicketListQuery(where, filters);
  }

  findAll(filters?: FilterTicketsDto) {
    const where = this.buildWhereClause(filters);
    return this.executeTicketListQuery(where, filters);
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

  async updateStatus(
    id: number,
    dto: UpdateTicketStatusDto,
    actor: AuthenticatedUser,
  ) {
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

    const updatedTicket = await this.prisma.ticket.update({
      where: { id },
      data,
      include: TICKET_INCLUDE,
    });

    const comentarioLimpio = dto.comentario?.trim();
    if (comentarioLimpio) {
      await this.prisma.comentarioTicket.create({
        data: {
          contenido: comentarioLimpio,
          ticketId: id,
          autorId: actor.id,
        },
      });
    }

    await this.notificationsService.notificarCambioEstado(
      updatedTicket,
      ticket.estado,
      dto.estado,
      actor.id,
    );

    return updatedTicket;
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

  async getMetrics() {
    const [estadoGroups, categoriaGroups, categorias, ticketsTiempo] =
      await Promise.all([
        this.prisma.ticket.groupBy({
          by: ['estado'],
          _count: { _all: true },
        }),
        this.prisma.ticket.groupBy({
          by: ['categoriaId'],
          _count: { _all: true },
        }),
        this.prisma.categoria.findMany({
          select: {
            id: true,
            nombre: true,
            activa: true,
          },
          orderBy: { nombre: 'asc' },
        }),
        this.prisma.ticket.findMany({
          select: {
            id: true,
            estado: true,
            categoriaId: true,
            creadoEn: true,
            resueltoEn: true,
            cerradoEn: true,
            comentarios: {
              select: {
                creadoEn: true,
                autor: {
                  select: {
                    rol: true,
                  },
                },
              },
              orderBy: { creadoEn: 'asc' },
            },
          },
        }),
      ]);

    const estadoCountMap = new Map<EstadoTicket, number>(
      estadoGroups.map((item) => [item.estado, item._count._all]),
    );

    const porEstado = Object.values(EstadoTicket).map((estado) => ({
      estado,
      total: estadoCountMap.get(estado) ?? 0,
    }));

    const categoriaCountMap = new Map<number, number>(
      categoriaGroups.map((item) => [item.categoriaId, item._count._all]),
    );

    const duracionesResolucionGlobal: number[] = [];
    const resolucionPorCategoriaMap = new Map<number, number[]>();
    const respuestaPorCategoriaMap = new Map<number, number[]>();

    for (const ticket of ticketsTiempo) {
      const fechaResolucion =
        ticket.resueltoEn ??
        (ticket.estado === EstadoTicket.CERRADO ? ticket.cerradoEn : null);

      if (fechaResolucion) {
        const diffResolucionMs = Math.max(
          0,
          fechaResolucion.getTime() - ticket.creadoEn.getTime(),
        );
        duracionesResolucionGlobal.push(diffResolucionMs);

        const listaRes = resolucionPorCategoriaMap.get(ticket.categoriaId) ?? [];
        listaRes.push(diffResolucionMs);
        resolucionPorCategoriaMap.set(ticket.categoriaId, listaRes);
      }

      const primeraRespuestaSoporte = ticket.comentarios.find(
        (c) => c.autor.rol === Rol.AGENTE || c.autor.rol === Rol.ADMIN,
      );

      if (primeraRespuestaSoporte) {
        const diffRespuestaMs = Math.max(
          0,
          primeraRespuestaSoporte.creadoEn.getTime() - ticket.creadoEn.getTime(),
        );
        const listaResp = respuestaPorCategoriaMap.get(ticket.categoriaId) ?? [];
        listaResp.push(diffRespuestaMs);
        respuestaPorCategoriaMap.set(ticket.categoriaId, listaResp);
      }
    }

    const calcularPromedio = (valores: number[]) => {
      if (valores.length === 0) return 0;
      const suma = valores.reduce((acc, val) => acc + val, 0);
      return Math.round(suma / valores.length);
    };

    const msAMinutos = (ms: number) =>
      Number((ms / (1000 * 60)).toFixed(2));

    const msAHoras = (ms: number) =>
      Number((ms / (1000 * 60 * 60)).toFixed(2));

    const promedioGeneralMs = calcularPromedio(duracionesResolucionGlobal);

    const porCategoria = categorias.map((cat) => {
      const tiemposResCat = resolucionPorCategoriaMap.get(cat.id) ?? [];
      const tiemposRespCat = respuestaPorCategoriaMap.get(cat.id) ?? [];
      const promResMs = calcularPromedio(tiemposResCat);
      const promRespMs = calcularPromedio(tiemposRespCat);

      return {
        categoriaId: cat.id,
        nombre: cat.nombre,
        activa: cat.activa,
        totalTickets: categoriaCountMap.get(cat.id) ?? 0,
        ticketsResueltos: tiemposResCat.length,
        promedioResolucionMs: promResMs,
        promedioResolucionMinutos: msAMinutos(promResMs),
        promedioResolucionHoras: msAHoras(promResMs),
        promedioRespuestaMs: promRespMs,
        promedioRespuestaMinutos: msAMinutos(promRespMs),
      };
    });

    return {
      resumenGeneral: {
        totalTickets: ticketsTiempo.length,
        ticketsResueltos: duracionesResolucionGlobal.length,
        promedioResolucionMs: promedioGeneralMs,
        promedioResolucionMinutos: msAMinutos(promedioGeneralMs),
        promedioResolucionHoras: msAHoras(promedioGeneralMs),
      },
      porEstado,
      porCategoria,
    };
  }
}