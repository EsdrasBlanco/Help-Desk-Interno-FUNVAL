import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  ExceptionFilter,
  HttpException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    let httpException: HttpException;

    switch (exception.code) {
      case 'P2002':
        httpException = new ConflictException(
          'Ya existe un registro con estos valores únicos',
        );
        break;
      case 'P2025':
        httpException = new NotFoundException('Registro no encontrado');
        break;
      case 'P2003':
        httpException = new BadRequestException(
          'Referencia inválida o el registro tiene elementos asociados activos',
        );
        break;
      default:
        httpException = new InternalServerErrorException(
          'Error inesperado al procesar la operación solicitada',
        );
        break;
    }

    const statusCode = httpException.getStatus();
    const raw = httpException.getResponse() as {
      message?: string | string[];
      error?: string;
    };

    response.status(statusCode).json({
      statusCode,
      error: raw.error ?? 'Error',
      message: raw.message ?? httpException.message,
      path: request?.originalUrl ?? request?.url ?? '',
      timestamp: new Date().toISOString(),
    });
  }
}
