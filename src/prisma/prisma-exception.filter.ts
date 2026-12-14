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
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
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
          'Error inesperado en la operación de base de datos',
        );
        break;
    }

    response
      .status(httpException.getStatus())
      .json(httpException.getResponse());
  }
}
