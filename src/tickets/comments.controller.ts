import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import type { Request as ExpressRequest } from 'express';
import {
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
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CommentsService } from './comments.service.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';

interface AuthenticatedRequest extends ExpressRequest {
  user: AuthenticatedUser;
}

@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiTags('Comentarios')
@Controller('tickets/:ticketId/comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Post()
  @ApiOperation({
    summary: 'Añadir un comentario a un ticket (EMPLEADO solo en propios)',
  })
  @ApiCreatedResponse({ description: 'Comentario registrado exitosamente' })
  @ApiUnauthorizedResponse({ description: 'Token inválido o ausente' })
  @ApiForbiddenResponse({
    description: 'Un empleado solo puede comentar en sus propios tickets',
  })
  @ApiNotFoundResponse({ description: 'El ticket especificado no existe' })
  create(
    @Param('ticketId', ParseIntPipe) ticketId: number,
    @Body() dto: CreateCommentDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.commentsService.create(ticketId, dto, req.user);
  }

  @Get()
  @ApiOperation({
    summary: 'Ver el historial de comentarios de un ticket en orden cronológico',
  })
  @ApiOkResponse({
    description:
      'Listado cronológico de comentarios con autor y fecha sin datos sensibles',
  })
  @ApiUnauthorizedResponse({ description: 'Token inválido o ausente' })
  @ApiForbiddenResponse({
    description:
      'Un empleado no puede leer los comentarios de tickets que no son suyos',
  })
  @ApiNotFoundResponse({ description: 'El ticket especificado no existe' })
  findAll(
    @Param('ticketId', ParseIntPipe) ticketId: number,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.commentsService.findByTicket(ticketId, req.user);
  }
}