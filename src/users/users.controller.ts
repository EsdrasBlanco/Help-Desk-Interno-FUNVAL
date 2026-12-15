import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Rol } from '../generated/prisma/enums.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN)
@ApiUnauthorizedResponse({ description: 'Token inválido o ausente' })
@ApiForbiddenResponse({
  description: 'No tienes permisos para acceder a este recurso (requiere rol ADMIN)',
})
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @ApiOperation({
    summary: '[ADMIN] Crea un nuevo usuario (ADMIN o AGENTE)',
  })
  create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @Get()
  @Roles(Rol.ADMIN, Rol.AGENTE)
  @HttpCode(200)
  @ApiOperation({
    summary: '[ADMIN | AGENTE] Lista usuarios con filtros opcionales',
  })
  @ApiQuery({ name: 'rol', required: false, enum: Rol })
  @ApiQuery({ name: 'activo', required: false, type: Boolean })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Buscar por nombre o correo',
  })
  findAll(
    @Query('rol') rol?: Rol,
    @Query('activo', new ParseBoolPipe({ optional: true })) activo?: boolean,
    @Query('search') search?: string,
  ) {
    return this.usersService.findAll({ rol, activo, search });
  }

  @Get(':id')
  @ApiOperation({ summary: '[ADMIN] Obtiene un usuario por ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: '[ADMIN] Actualiza credenciales, datos básicos o rol de un usuario',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.usersService.update(id, updateUserDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: '[ADMIN] Desactiva (soft delete) un usuario' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.remove(id);
  }

  @Patch(':id/restore')
  @ApiOperation({ summary: '[ADMIN] Restaura un usuario desactivado' })
  restore(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.restore(id);
  }
}
