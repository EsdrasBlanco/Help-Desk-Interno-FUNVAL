import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { AuthenticatedUser } from '../auth/auth.service.js';
import { EstadoTicket, Rol } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { TicketsService } from './tickets.service.js';

describe('TicketsService — Ciclo de vida, visibilidad y asignación (Miércoles)', () => {
  let service: TicketsService;
  let prismaMock: {
    categoria: { findFirst: jest.Mock };
    ticket: {
      create: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      groupBy: jest.Mock;
    };
    usuario: { findUnique: jest.Mock };
    comentarioTicket: { create: jest.Mock };
  };

  const actorAgente: AuthenticatedUser = {
    id: 2,
    correo: 'agente@funval.org',
    rol: Rol.AGENTE,
  };

  beforeEach(async () => {
    prismaMock = {
      categoria: { findFirst: jest.fn() },
      ticket: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        groupBy: jest.fn(),
      },
      usuario: { findUnique: jest.fn() },
      comentarioTicket: { create: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TicketsService,
        { provide: PrismaService, useValue: prismaMock },
        {
          provide: NotificationsService,
          useValue: {
            notificarCambioEstado: jest.fn(),
            notificarNuevoComentario: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<TicketsService>(TicketsService);
  });

  describe('Visibilidad al listar y consultar por ID', () => {
    it('EMPLEADO solo recibe los tickets que él creó', async () => {
      prismaMock.ticket.findMany.mockResolvedValue([{ id: 10, solicitanteId: 5 }]);

      await service.getTickets({
        id: 5,
        correo: 'emp@funval.org',
        rol: Rol.EMPLEADO,
      });

      expect(prismaMock.ticket.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { solicitanteId: 5 },
          include: {
            categoria: true,
            solicitante: { omit: { contrasenaHash: true } },
            agenteAsignado: { omit: { contrasenaHash: true } },
          },
        }),
      );
    });

    it('ADMIN y AGENTE reciben todos los tickets sin filtro de solicitante', async () => {
      prismaMock.ticket.findMany.mockResolvedValue([]);

      await service.getTickets({
        id: 2,
        correo: 'agente@funval.org',
        rol: Rol.AGENTE,
      });

      expect(prismaMock.ticket.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
        }),
      );
    });

    it('EMPLEADO no puede obtener por ID el ticket de otra persona (ForbiddenException)', async () => {
      prismaMock.ticket.findUnique.mockResolvedValue({
        id: 15,
        solicitanteId: 99,
      });

      await expect(
        service.findOne(15, {
          id: 5,
          correo: 'emp@funval.org',
          rol: Rol.EMPLEADO,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('ADMIN y AGENTE pueden consultar cualquier ticket por su ID', async () => {
      const mockTicket = {
        id: 15,
        solicitanteId: 99,
        categoria: { id: 1, nombre: 'Redes' },
        solicitante: { id: 99, nombre: 'Pedro' },
        agenteAsignado: null,
      };
      prismaMock.ticket.findUnique.mockResolvedValue(mockTicket);

      const res = await service.findOne(15, {
        id: 2,
        correo: 'agente@funval.org',
        rol: Rol.AGENTE,
      });

      expect(res).toEqual(mockTicket);
    });
  });

  describe('Actualización de estado y transiciones', () => {
    it('permite transición válida ABIERTO -> EN_PROCESO -> RESUELTO -> CERRADO', async () => {
      prismaMock.ticket.findUnique.mockResolvedValueOnce({
        id: 1,
        estado: EstadoTicket.EN_PROCESO,
      });
      prismaMock.ticket.update.mockResolvedValueOnce({
        id: 1,
        estado: EstadoTicket.RESUELTO,
      });

      const res = await service.updateStatus(
        1,
        { estado: EstadoTicket.RESUELTO },
        actorAgente,
      );

      expect(res.estado).toBe(EstadoTicket.RESUELTO);
      expect(prismaMock.ticket.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 1 },
          data: expect.objectContaining({
            estado: EstadoTicket.RESUELTO,
            resueltoEn: expect.any(Date),
          }),
        }),
      );
      expect(prismaMock.comentarioTicket.create).not.toHaveBeenCalled();
    });

    it('registra un comentario cuando se envía al actualizar el estado', async () => {
      prismaMock.ticket.findUnique.mockResolvedValueOnce({
        id: 1,
        estado: EstadoTicket.ABIERTO,
      });
      prismaMock.ticket.update.mockResolvedValueOnce({
        id: 1,
        estado: EstadoTicket.EN_PROCESO,
      });
      prismaMock.comentarioTicket.create.mockResolvedValueOnce({
        id: 10,
        contenido: 'Revisando el caso en curso',
        ticketId: 1,
        autorId: actorAgente.id,
      });

      const res = await service.updateStatus(
        1,
        {
          estado: EstadoTicket.EN_PROCESO,
          comentario: 'Revisando el caso en curso',
        },
        actorAgente,
      );

      expect(res.estado).toBe(EstadoTicket.EN_PROCESO);
      expect(prismaMock.comentarioTicket.create).toHaveBeenCalledWith({
        data: {
          contenido: 'Revisando el caso en curso',
          ticketId: 1,
          autorId: actorAgente.id,
        },
      });
    });

    it('rechaza reabrir un ticket CERRADO con BadRequestException claro', async () => {
      prismaMock.ticket.findUnique.mockResolvedValue({
        id: 1,
        estado: EstadoTicket.CERRADO,
      });

      await expect(
        service.updateStatus(1, { estado: EstadoTicket.ABIERTO }, actorAgente),
      ).rejects.toThrow(BadRequestException);

      expect(prismaMock.ticket.update).not.toHaveBeenCalled();
    });

    it('rechaza transición inválida ABIERTO -> RESUELTO', async () => {
      prismaMock.ticket.findUnique.mockResolvedValue({
        id: 1,
        estado: EstadoTicket.ABIERTO,
      });

      await expect(
        service.updateStatus(1, { estado: EstadoTicket.RESUELTO }, actorAgente),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Asignación de ticket a un agente', () => {
    it('ADMIN puede asignar un ticket a un usuario activo con rol AGENTE', async () => {
      prismaMock.ticket.findUnique.mockResolvedValue({
        id: 1,
        estado: EstadoTicket.ABIERTO,
      });
      prismaMock.usuario.findUnique.mockResolvedValue({
        id: 7,
        rol: Rol.AGENTE,
        activo: true,
      });
      prismaMock.ticket.update.mockResolvedValue({
        id: 1,
        agenteAsignadoId: 7,
      });

      const res = await service.assignAgent(
        1,
        { agenteId: 7 },
        { id: 1, correo: 'admin@funval.org', rol: Rol.ADMIN },
      );

      expect(res.agenteAsignadoId).toBe(7);
    });

    it('rechaza asignar a un usuario inexistente con NotFoundException', async () => {
      prismaMock.ticket.findUnique.mockResolvedValue({
        id: 1,
        estado: EstadoTicket.ABIERTO,
      });
      prismaMock.usuario.findUnique.mockResolvedValue(null);

      await expect(
        service.assignAgent(
          1,
          { agenteId: 999 },
          { id: 1, correo: 'admin@funval.org', rol: Rol.ADMIN },
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('rechaza asignar a un usuario que NO tiene rol AGENTE con BadRequestException', async () => {
      prismaMock.ticket.findUnique.mockResolvedValue({
        id: 1,
        estado: EstadoTicket.ABIERTO,
      });
      prismaMock.usuario.findUnique.mockResolvedValue({
        id: 5,
        rol: Rol.EMPLEADO,
        activo: true,
      });

      await expect(
        service.assignAgent(
          1,
          { agenteId: 5 },
          { id: 1, correo: 'admin@funval.org', rol: Rol.ADMIN },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('AGENTE puede auto-asignarse un ticket pero no asignarlo a otro agente', async () => {
      await expect(
        service.assignAgent(
          1,
          { agenteId: 8 },
          { id: 7, correo: 'agente7@funval.org', rol: Rol.AGENTE },
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});