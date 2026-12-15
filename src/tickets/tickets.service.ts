import { Injectable, NotFoundException } from '@nestjs/common';
import { EstadoTicket } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTicketDto } from './dto/create-ticket.dto.js';

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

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
      include: {
        categoria: true,
        solicitante: {
          omit: { contrasenaHash: true },
        },
      },
    });
  }
}
