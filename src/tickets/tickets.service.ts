import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { EstadoTicket } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTicketDto } from './dto/create-ticket.dto.js';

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
      select: ticketSelect,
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
