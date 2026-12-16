import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { EstadoTicket } from '../../generated/prisma/enums.js';

export class UpdateTicketStatusDto {
  @ApiProperty({
    enum: EstadoTicket,
    example: EstadoTicket.EN_PROCESO,
    description: 'Nuevo estado del ticket (ABIERTO, EN_PROCESO, RESUELTO, CERRADO)',
  })
  @IsEnum(EstadoTicket, {
    message:
      'El estado debe ser uno de los valores válidos: ABIERTO, EN_PROCESO, RESUELTO o CERRADO',
  })
  estado!: EstadoTicket;
}
