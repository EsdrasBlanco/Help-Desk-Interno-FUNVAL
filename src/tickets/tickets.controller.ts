import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  Request,
  UseGuards,
} from '@nestjs/common';
import type { Request as ExpressRequest } from 'express';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.service.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { EstadoTicket, Rol } from '../generated/prisma/enums.js';
import { CreateTicketDto } from './dto/create-ticket.dto.js';
import { TicketsService } from './tickets.service.js';

interface AuthenticatedRequest extends ExpressRequest {
  user: AuthenticatedUser;
}

@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiTags('Tickets')
@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) { }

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

  @Get('mis-tickets')
  @Roles(Rol.EMPLEADO)
  @ApiOperation({
    summary: '[EMPLEADO] Lista los tickets del empleado autenticado',
  })
  @ApiQuery({ name: 'estado', required: false, enum: EstadoTicket })
  findMisTickets(
    @Req() req: any,
    @Query('estado') estadoTicket?: EstadoTicket,
  ) {
    return this.ticketsService.findMisTickets(req.user.id, estadoTicket);
  }
}
