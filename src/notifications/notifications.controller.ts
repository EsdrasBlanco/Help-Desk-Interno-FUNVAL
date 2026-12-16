import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Request,
  UseGuards,
} from '@nestjs/common';
import type { Request as ExpressRequest } from 'express';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/auth.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { NotificationsService } from './notifications.service.js';

interface AuthenticatedRequest extends ExpressRequest {
  user: AuthenticatedUser;
}

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@ApiUnauthorizedResponse({ description: 'Token inválido o ausente' })
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('mis-notificaciones')
  @ApiOperation({
    summary: '[Autenticado] Lista las notificaciones del usuario conectado',
  })
  @ApiOkResponse({ description: 'Listado de notificaciones del usuario' })
  findMyNotifications(@Request() req: AuthenticatedRequest) {
    return this.notificationsService.findMyNotifications(req.user.id);
  }

  @Patch(':id/leer')
  @ApiOperation({
    summary: '[Autenticado] Marca una notificación como leída',
  })
  @ApiOkResponse({ description: 'Notificación marcada como leída' })
  @ApiNotFoundResponse({ description: 'Notificación no encontrada' })
  markAsRead(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.notificationsService.markAsRead(id, req.user.id);
  }
}
