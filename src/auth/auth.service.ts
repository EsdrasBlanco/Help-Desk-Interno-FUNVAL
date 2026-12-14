import { Injectable } from '@nestjs/common';
import { Rol } from '../generated/prisma/enums.js';
import { UserService } from '../user/user.service.js';
import { RegisterDto } from './dto/register.dto.js';

@Injectable()
export class AuthService {
  constructor(private readonly userService: UserService) {}

  register(dto: RegisterDto) {
    return this.userService.create({
      nombre: dto.nombre,
      correo: dto.correo,
      contrasena: dto.contrasena,
      rol: Rol.EMPLEADO,
    });
  }
}
