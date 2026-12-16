import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { EstadoTicket } from '../../generated/prisma/enums.js';

export class UpdateTicketStatusDto {
  @ApiProperty({ enum: EstadoTicket })
  @IsEnum(EstadoTicket)
  estado: EstadoTicket;

  @ApiPropertyOptional({
    example: 'Estamos revisando el caso y avanzando con la solución.',
    description: 'Comentario opcional explicando cómo va el proceso o el motivo del cambio de estado',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comentario?: string;
}