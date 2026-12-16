import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { CategoriasService } from './categorias.service';
import { CreateCategoriaDto } from './dto/create-categoria.dto';
import { UpdateCategoriaDto } from './dto/update-categoria.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

const Rol = {
  ADMIN: 'ADMIN',
  AGENTE: 'AGENTE',
  EMPLEADO: 'EMPLEADO',
} as const;

@ApiTags('Categorias')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('categorias')
export class CategoriasController {
  constructor(private readonly categoriasService: CategoriasService) {}

  @Post()
  @Roles(Rol.ADMIN, Rol.AGENTE)
  create(@Body() dto: CreateCategoriaDto) {
    return this.categoriasService.create(dto);
  }

  @Get()
  @Roles(Rol.ADMIN, Rol.AGENTE, Rol.EMPLEADO)
  findAll(@Req() req: any) {
    const soloActivas = req.user?.rol === Rol.EMPLEADO;
    return this.categoriasService.findAll(soloActivas);
  }

  @Get(':id')
  @Roles(Rol.ADMIN, Rol.AGENTE, Rol.EMPLEADO)
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
  ) {
    const soloActiva = req.user?.rol === Rol.EMPLEADO;
    return this.categoriasService.findOne(id, soloActiva);
  }

  @Patch(':id')
  @Roles(Rol.ADMIN, Rol.AGENTE)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoriaDto,
  ) {
    return this.categoriasService.update(id, dto);
  }

  @Delete(':id')
  @Roles(Rol.ADMIN, Rol.AGENTE)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.categoriasService.deactivate(id);
  }
}