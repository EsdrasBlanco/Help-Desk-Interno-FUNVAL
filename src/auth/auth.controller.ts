import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({
    summary: 'Registrar una nueva cuenta de empleado en el sistema (US-03)',
  })
  @ApiCreatedResponse({
    description: 'Usuario registrado exitosamente (sin exponer la contraseña)',
  })
  @ApiConflictResponse({
    description: 'El correo electrónico ya se encuentra registrado',
  })
  @ApiBadRequestResponse({
    description: 'Datos de entrada inválidos o incompletos',
  })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }
}
