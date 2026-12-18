import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { EstadoTicket } from '../../generated/prisma/enums.js';

export class FilterTicketsDto {
  @ApiPropertyOptional({
    enum: EstadoTicket,
    description: 'Filtrar por estado actual del ticket',
  })
  @IsOptional()
  @IsEnum(EstadoTicket, {
    message:
      'El filtro estado debe ser uno de: ABIERTO, EN_PROCESO, RESUELTO o CERRADO',
  })
  estado?: EstadoTicket;

  @ApiPropertyOptional({
    example: 1,
    description: 'Filtrar por ID de categoría',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'categoriaId debe ser un número entero' })
  @Min(1, { message: 'categoriaId debe ser mayor o igual a 1' })
  categoriaId?: number;

  @ApiPropertyOptional({
    example: 2,
    description: 'Filtrar por ID del agente asignado',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'agenteAsignadoId debe ser un número entero' })
  @Min(1, { message: 'agenteAsignadoId debe ser mayor o igual a 1' })
  agenteAsignadoId?: number;

  @ApiPropertyOptional({
    example: 'VPN',
    description: 'Búsqueda por texto en título o descripción',
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(180)
  search?: string;

  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description:
      'Número de página (opcional; al enviar page o limit devuelve respuesta paginada con meta)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page debe ser un número entero' })
  @Min(1, { message: 'page debe ser mayor o igual a 1' })
  page?: number;

  @ApiPropertyOptional({
    example: 10,
    minimum: 1,
    maximum: 100,
    description:
      'Cantidad de registros por página (opcional; máximo 100)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit debe ser un número entero' })
  @Min(1, { message: 'limit debe ser mayor o igual a 1' })
  @Max(100, { message: 'limit no puede superar 100 registros' })
  limit?: number;
}
