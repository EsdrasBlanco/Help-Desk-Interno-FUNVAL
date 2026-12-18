import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';

export interface UnifiedErrorResponse {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

const HTTP_ERROR_NAMES: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'Bad Request',
  [HttpStatus.UNAUTHORIZED]: 'Unauthorized',
  [HttpStatus.FORBIDDEN]: 'Forbidden',
  [HttpStatus.NOT_FOUND]: 'Not Found',
  [HttpStatus.CONFLICT]: 'Conflict',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'Unprocessable Entity',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Too Many Requests',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Internal Server Error',
};

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const httpException = this.normalizeToHttpException(exception);
    const statusCode = httpException.getStatus();
    const rawResponse = httpException.getResponse();

    let message: string | string[] = 'Ocurrió un error al procesar la solicitud';
    let errorName = HTTP_ERROR_NAMES[statusCode] ?? 'Error';

    if (typeof rawResponse === 'string') {
      message = rawResponse;
    } else if (typeof rawResponse === 'object' && rawResponse !== null) {
      const body = rawResponse as {
        message?: string | string[];
        error?: string;
      };
      if (body.message !== undefined) {
        message = body.message;
      }
      if (typeof body.error === 'string' && body.error.trim().length > 0) {
        errorName = body.error;
      }
    }

    const payload: UnifiedErrorResponse = {
      statusCode,
      error: errorName,
      message,
      path: request?.originalUrl ?? request?.url ?? '',
      timestamp: new Date().toISOString(),
    };

    response.status(statusCode).json(payload);
  }

  private normalizeToHttpException(exception: unknown): HttpException {
    if (exception instanceof HttpException) {
      return exception;
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          return new ConflictException(
            'Ya existe un registro con estos valores únicos',
          );
        case 'P2025':
          return new NotFoundException('Registro no encontrado');
        case 'P2003':
          return new BadRequestException(
            'Referencia inválida o el registro tiene elementos asociados activos',
          );
        default:
          this.logger.error(
            `Error conocido de base de datos (${exception.code})`,
          );
          return new InternalServerErrorException(
            'Error inesperado al procesar la operación solicitada',
          );
      }
    }

    if (
      exception instanceof Prisma.PrismaClientValidationError ||
      exception instanceof Prisma.PrismaClientInitializationError ||
      exception instanceof Prisma.PrismaClientRustPanicError ||
      exception instanceof Prisma.PrismaClientUnknownRequestError
    ) {
      this.logger.error('Error interno del motor de datos interceptado');
      return new InternalServerErrorException(
        'Error interno del servidor al procesar la solicitud',
      );
    }

    this.logger.error(
      `Excepción no controlada: ${exception instanceof Error ? exception.name : 'UnknownError'}`,
    );
    return new InternalServerErrorException(
      'Error interno del servidor',
    );
  }
}
