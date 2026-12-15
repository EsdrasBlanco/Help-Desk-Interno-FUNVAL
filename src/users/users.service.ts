import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { Prisma } from '../generated/prisma/client.js';
import { Rol } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByCorreo(correo: string) {
    return this.prisma.usuario.findUnique({
      where: { correo },
    });
  }

  async create(dto: CreateUserDto) {
    const correoNormalizado = dto.correo.trim().toLowerCase();
    const existente = await this.prisma.usuario.findUnique({
      where: { correo: correoNormalizado },
    });

    if (existente) {
      throw new ConflictException(
        'El correo electrónico ya se encuentra registrado',
      );
    }

    const contrasenaHash = await bcrypt.hash(dto.contrasena, 10);

    return this.prisma.usuario.create({
      data: {
        nombre: dto.nombre.trim(),
        correo: correoNormalizado,
        contrasenaHash,
        rol: dto.rol ?? Rol.EMPLEADO,
      },
      omit: { contrasenaHash: true },
    });
  }

  findAll(filters: { rol?: Rol; activo?: boolean; search?: string }) {
    const where: Prisma.UsuarioWhereInput = {};

    if (filters.rol) {
      where.rol = filters.rol;
    }

    if (filters.activo !== undefined) {
      where.activo = filters.activo;
    }

    if (filters.search?.trim()) {
      const term = filters.search.trim();
      where.OR = [
        { nombre: { contains: term, mode: 'insensitive' } },
        { correo: { contains: term, mode: 'insensitive' } },
      ];
    }

    return this.prisma.usuario.findMany({
      where,
      omit: { contrasenaHash: true },
      orderBy: { creadoEn: 'desc' },
    });
  }

  async findOne(id: number) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id },
      omit: { contrasenaHash: true },
    });

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    return usuario;
  }

  async update(id: number, dto: UpdateUserDto) {
    await this.findOne(id);

    const data: Prisma.UsuarioUpdateInput = {};

    if (dto.nombre !== undefined) {
      data.nombre = dto.nombre.trim();
    }

    if (dto.correo !== undefined) {
      const correoNormalizado = dto.correo.trim().toLowerCase();
      const existente = await this.prisma.usuario.findUnique({
        where: { correo: correoNormalizado },
      });
      if (existente && existente.id !== id) {
        throw new ConflictException(
          'El correo electrónico ya se encuentra registrado',
        );
      }
      data.correo = correoNormalizado;
    }

    if (dto.contrasena !== undefined) {
      data.contrasenaHash = await bcrypt.hash(dto.contrasena, 10);
    }

    if (dto.rol !== undefined) {
      data.rol = dto.rol;
    }

    return this.prisma.usuario.update({
      where: { id },
      data,
      omit: { contrasenaHash: true },
    });
  }

  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.usuario.update({
      where: { id },
      data: { activo: false },
      omit: { contrasenaHash: true },
    });
  }

  async restore(id: number) {
    await this.findOne(id);
    return this.prisma.usuario.update({
      where: { id },
      data: { activo: true },
      omit: { contrasenaHash: true },
    });
  }
}
