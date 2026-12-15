import { ForbiddenException, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { Rol } from '../generated/prisma/enums.js';
import { UsersService } from '../users/users.service.js';
import { MyUpdateDto } from './dto/my-update.dto.js';
import { RegisterDto } from './dto/register.dto.js';

export interface JwtPayload {
  sub: number;
  id: number;
  correo: string;
  rol: Rol;
}

export interface AuthenticatedUser {
  id: number;
  correo: string;
  rol: Rol;
  nombre?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
  ) {}

  register(dto: RegisterDto) {
    return this.usersService.create({
      nombre: dto.nombre,
      correo: dto.correo,
      contrasena: dto.contrasena,
      rol: Rol.EMPLEADO,
    });
  }

  async validateUser(correo: string, contrasena: string) {
    const correoNormalizado = correo.trim().toLowerCase();
    const user = await this.usersService.findByCorreo(correoNormalizado);

    if (!user || !(await bcrypt.compare(contrasena, user.contrasenaHash))) {
      return null;
    }

    if (!user.activo) {
      throw new ForbiddenException(
        'Tu cuenta se encuentra inactiva y no puede iniciar sesión',
      );
    }

    const { contrasenaHash: _contrasenaHash, ...result } = user;
    return result;
  }

  async login(user: AuthenticatedUser) {
    const payload: JwtPayload = {
      sub: user.id,
      id: user.id,
      correo: user.correo,
      rol: user.rol,
    };

    return {
      access_token: await this.jwtService.signAsync(payload),
      usuario: {
        id: user.id,
        nombre: user.nombre,
        correo: user.correo,
        rol: user.rol,
      },
    };
  }

  myProfile(userId: number) {
    return this.usersService.findOne(userId);
  }

  myUpdate(userId: number, dto: MyUpdateDto) {
    return this.usersService.update(userId, {
      nombre: dto.nombre,
      contrasena: dto.contrasena,
    });
  }
}
