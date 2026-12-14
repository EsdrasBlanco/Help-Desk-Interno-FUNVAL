import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'empleado@funval.org' })
  @IsEmail({}, { message: 'El correo electrónico no es válido' })
  @IsNotEmpty({ message: 'El correo electrónico es obligatorio' })
  correo!: string;

  @ApiProperty({ example: 'ClaveSegura123' })
  @IsString()
  @IsNotEmpty({ message: 'La contraseña es obligatoria' })
  contrasena!: string;
}
