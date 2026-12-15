import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Rol } from '../../generated/prisma/enums.js';

export class CreateUserDto {
  @ApiProperty({ example: 'Carlos Agente', minLength: 2, maxLength: 120 })
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres' })
  @MaxLength(120, { message: 'El nombre no puede superar 120 caracteres' })
  nombre!: string;

  @ApiProperty({ example: 'agente2@funval.org' })
  @IsEmail({}, { message: 'El correo electrónico no es válido' })
  @IsNotEmpty({ message: 'El correo electrónico es obligatorio' })
  correo!: string;

  @ApiProperty({ example: 'Password123!', minLength: 6, maxLength: 100 })
  @IsString()
  @IsNotEmpty({ message: 'La contraseña es obligatoria' })
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres' })
  @MaxLength(100, { message: 'La contraseña no puede superar 100 caracteres' })
  contrasena!: string;

  @ApiPropertyOptional({ enum: Rol, default: Rol.EMPLEADO })
  @IsOptional()
  @IsEnum(Rol, { message: 'El rol debe ser ADMIN, AGENTE o EMPLEADO' })
  rol?: Rol;
}
