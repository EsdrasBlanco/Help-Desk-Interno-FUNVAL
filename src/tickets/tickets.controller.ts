import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import type { Request as ExpressRequest } from 'express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.service.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Rol } from '../generated/prisma/enums.js';
import { AssignTicketDto } from './dto/assign-ticket.dto.js';
import { CreateTicketDto } from './dto/create-ticket.dto.js';
import { FilterTicketsDto } from './dto/filter-tickets.dto.js';
import { UpdateTicketStatusDto } from './dto/update-ticket-status.dto.js';
import { TicketsService } from './tickets.service.js';

interface AuthenticatedRequest extends ExpressRequest {
  user: AuthenticatedUser;
}

@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiTags('Tickets')
@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Listar tickets según rol en servidor con filtros y paginación opcionales (EMPLEADO: solo propios | ADMIN/AGENTE: todos)',
  })
  @ApiOkResponse({
    description:
      'Listado de tickets con su categoría, solicitante y agente asignado (o respuesta paginada si se envía page/limit)',
  })
  getMyTickets(
    @Request() req: AuthenticatedRequest,
    @Query() filters: FilterTicketsDto,
  ) {
    return this.ticketsService.getTickets(req.user, filters);
  }

  @Post()
  @Roles(Rol.EMPLEADO)
  @ApiOperation({
    summary: '[EMPLEADO] Crea un nuevo ticket en estado ABIERTO',
  })
  @ApiCreatedResponse({ description: 'Ticket creado exitosamente' })
  @ApiUnauthorizedResponse({ description: 'Token inválido o ausente' })
  @ApiForbiddenResponse({
    description: 'Solo usuarios con rol EMPLEADO pueden crear tickets',
  })
  @ApiNotFoundResponse({
    description: 'La categoría especificada no existe o no está activa',
  })
  create(
    @Request() req: AuthenticatedRequest,
    @Body() createTicketDto: CreateTicketDto,
  ) {
    return this.ticketsService.create(req.user.id, createTicketDto);
  }

  @Get('all')
  @Roles(Rol.ADMIN, Rol.AGENTE)
  @ApiOperation({
    summary:
      '[ADMIN | AGENTE] Lista todos los tickets del sistema con filtros y paginación opcionales',
  })
  @ApiOkResponse({
    description:
      'Todos los tickets incluyendo categoría, solicitante y agente asignado',
  })
  @ApiForbiddenResponse({
    description: 'Solo personal interno (ADMIN o AGENTE) puede listar todo',
  })
  findAll(@Query() filters: FilterTicketsDto) {
    return this.ticketsService.findAll(filters);
  }

  @Get('metrics')
  @Roles(Rol.ADMIN, Rol.AGENTE)
  @ApiOperation({
    summary:
      '[ADMIN | AGENTE] Consultar métricas agrupadas de tickets y tiempos promedio',
  })
  @ApiOkResponse({
    description:
      'Métricas por estado, por categoría (incluyendo ceros) y promedios de resolución y respuesta',
  })
  @ApiUnauthorizedResponse({ description: 'Token inválido o ausente' })
  @ApiForbiddenResponse({
    description: 'Solo usuarios con rol ADMIN o AGENTE pueden consultar métricas',
  })
  getMetrics() {
    return this.ticketsService.getMetrics();
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'Obtener ticket por ID (EMPLEADO: solo si él lo creó | ADMIN/AGENTE: cualquiera)',
  })
  @ApiOkResponse({ description: 'Detalle del ticket' })
  @ApiForbiddenResponse({
    description: 'El empleado no puede consultar tickets de otra persona',
  })
  @ApiNotFoundResponse({ description: 'El ticket no existe' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.ticketsService.findOne(id, req.user);
  }

  @Patch(':id/status')
  @Roles(Rol.ADMIN, Rol.AGENTE)
  @ApiOperation({
    summary:
      '[ADMIN | AGENTE] Actualizar el estado de un ticket validando transiciones permitidas',
  })
  @ApiOkResponse({ description: 'Estado del ticket actualizado exitosamente' })
  @ApiBadRequestResponse({
    description: 'Transición de estado no permitida (ej. reabrir CERRADO)',
  })
  @ApiForbiddenResponse({
    description: 'Solo ADMIN o AGENTE pueden actualizar el estado de un ticket',
  })
  @ApiNotFoundResponse({ description: 'El ticket no existe' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTicketStatusDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.ticketsService.updateStatus(id, dto, req.user);
  }

  @Patch(':id/assign')
  @Roles(Rol.ADMIN, Rol.AGENTE)
  @ApiOperation({
    summary:
      '[ADMIN | AGENTE] Asignar un ticket a un usuario con rol AGENTE (AGENTE solo a sí mismo)',
  })
  @ApiOkResponse({ description: 'Ticket asignado al agente exitosamente' })
  @ApiBadRequestResponse({
    description: 'El usuario destino no tiene rol AGENTE o el ticket está CERRADO',
  })
  @ApiForbiddenResponse({
    description:
      'EMPLEADO no autorizado, o AGENTE intentando asignar a otro agente distinto',
  })
  @ApiNotFoundResponse({
    description: 'El ticket o el usuario agente especificado no existe',
  })
  assignAgent(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignTicketDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.ticketsService.assignAgent(id, dto, req.user);
  }
}