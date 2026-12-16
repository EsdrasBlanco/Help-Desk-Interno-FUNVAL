import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateCommentDto {
  @ApiProperty({
    example: 'Revisando el ticket, necesito confirmar el usuario de red.',
    description: 'Contenido del comentario en el ticket',
  })
  @IsString()
  @IsNotEmpty({ message: 'El comentario no puede estar vacío' })
  @MaxLength(2000)
  contenido: string;
}