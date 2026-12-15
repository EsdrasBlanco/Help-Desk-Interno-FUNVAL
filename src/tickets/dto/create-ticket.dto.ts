import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateTicketDto {
  @ApiProperty({
    example: 'No funciona la impresora del piso 2',
    minLength: 3,
    maxLength: 180,
  })
  @IsString()
  @IsNotEmpty({ message: 'El título es obligatorio' })
  @MinLength(3, { message: 'El título debe tener al menos 3 caracteres' })
  @MaxLength(180, { message: 'El título no puede superar 180 caracteres' })
  titulo!: string;

  @ApiProperty({
    example: 'Al enviar a imprimir un documento, la impresora muestra error de red.',
    minLength: 5,
  })
  @IsString()
  @IsNotEmpty({ message: 'La descripción es obligatoria' })
  @MinLength(5, { message: 'La descripción debe tener al menos 5 caracteres' })
  descripcion!: string;

  @ApiProperty({ example: 1, minimum: 1 })
  @IsInt({ message: 'El ID de categoría debe ser un número entero' })
  @Min(1, { message: 'El ID de categoría debe ser mayor o igual a 1' })
  categoriaId!: number;
}
