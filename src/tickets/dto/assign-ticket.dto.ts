import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class AssignTicketDto {
  @ApiProperty({
    example: 2,
    minimum: 1,
    description: 'ID del usuario activo con rol AGENTE al que se asignará el ticket',
  })
  @IsInt({ message: 'El ID del agente debe ser un número entero' })
  @Min(1, { message: 'El ID del agente debe ser mayor o igual a 1' })
  agenteId!: number;
}
