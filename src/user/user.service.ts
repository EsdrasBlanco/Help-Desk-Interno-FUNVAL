import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { Rol } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface CreateUsuarioInput {
  nombre: string;
  correo: string;
  contrasena: string;
  rol?: Rol;
}

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  findByCorreo(correo: string) {
    return this.prisma.usuario.findUnique({
      where: { correo },
    });
  }

  async create(input: CreateUsuarioInput) {
    const correoNormalizado = input.correo.trim().toLowerCase();
    const usuarioExistente = await this.findByCorreo(correoNormalizado);

    if (usuarioExistente) {
      throw new ConflictException(
        'El correo electrónico ya se encuentra registrado',
      );
    }

    const contrasenaHash = await bcrypt.hash(input.contrasena, 10);

    return this.prisma.usuario.create({
      data: {
        nombre: input.nombre.trim(),
        correo: correoNormalizado,
        contrasenaHash,
        rol: input.rol ?? Rol.EMPLEADO,
      },
      omit: { contrasenaHash: true },
    });
  }

  async findById(id: number) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id },
      omit: { contrasenaHash: true },
    });

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    return usuario;
  }

  async updateMyProfile(
    id: number,
    data: { nombre?: string; contrasena?: string },
  ) {
    await this.findById(id);

    const updateData: { nombre?: string; contrasenaHash?: string } = {};
    if (data.nombre !== undefined) {
      updateData.nombre = data.nombre.trim();
    }
    if (data.contrasena !== undefined) {
      updateData.contrasenaHash = await bcrypt.hash(data.contrasena, 10);
    }

    return this.prisma.usuario.update({
      where: { id },
      data: updateData,
      omit: { contrasenaHash: true },
    });
  }
}
