import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import type { Request as ExpressRequest } from 'express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthService, type AuthenticatedUser } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { MyUpdateDto } from './dto/my-update.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { LocalAuthGuard } from './guards/local-auth.guard.js';

interface AuthenticatedRequest extends ExpressRequest {
  user: AuthenticatedUser;
}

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

  @Post('login')
  @UseGuards(LocalAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '[Público] Inicia sesión con Passport Local y devuelve un JWT',
  })
  @ApiBody({ type: LoginDto })
  @ApiOkResponse({ description: 'Inicio de sesión exitoso con access_token' })
  @ApiUnauthorizedResponse({ description: 'Credenciales inválidas' })
  login(@Request() req: AuthenticatedRequest) {
    return this.authService.login(req.user);
  }

  @Get('myProfile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: '[Autenticado] Obtiene el perfil del usuario conectado',
  })
  @ApiOkResponse({ description: 'Perfil del usuario autenticado' })
  @ApiUnauthorizedResponse({ description: 'Token inválido o ausente' })
  myProfile(@Request() req: AuthenticatedRequest) {
    return this.authService.myProfile(req.user.id);
  }

  @Patch('myUpdate')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '[Autenticado] Actualiza el perfil del usuario conectado',
  })
  @ApiOkResponse({ description: 'Perfil actualizado exitosamente' })
  @ApiUnauthorizedResponse({ description: 'Token inválido o ausente' })
  myUpdate(
    @Request() req: AuthenticatedRequest,
    @Body() myUpdateDto: MyUpdateDto,
  ) {
    return this.authService.myUpdate(req.user.id, myUpdateDto);
  }
}
