import { ConflictException, Injectable } from '@nestjs/common';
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
}
