import { ConflictException, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import bcrypt from 'bcryptjs';
import { Rol } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';

describe('US-03 · Registro de usuario (AuthController / AuthService / UserService)', () => {
  let authController: AuthController;
  let prismaMock: {
    usuario: {
      findUnique: jest.Mock;
      create: jest.Mock;
    };
  };

  beforeEach(async () => {
    prismaMock = {
      usuario: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthService,
        UsersService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    authController = module.get<AuthController>(AuthController);
  });

  it('crea el usuario con UUID y rol EMPLEADO, hashea la contraseña y nunca expone contrasenaHash', async () => {
    prismaMock.usuario.findUnique.mockResolvedValue(null);
    prismaMock.usuario.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => ({
        id: '550e8400-e29b-41d4-a716-446655440000',
        nombre: data.nombre,
        correo: data.correo,
        rol: data.rol,
        activo: true,
        creadoEn: new Date(),
        actualizadoEn: new Date(),
      }),
    );

    const plainPassword = 'Password123!';
    const result = await authController.register({
      nombre: 'Juan Pérez',
      correo: 'empleado@funval.org',
      contrasena: plainPassword,
    });

    expect(prismaMock.usuario.create).toHaveBeenCalledTimes(1);
    const createCallArg = prismaMock.usuario.create.mock.calls[0][0] as {
      data: { contrasenaHash: string; rol: Rol };
      omit: { contrasenaHash: boolean };
    };

    // Contraseña no se guarda en texto plano
    expect(createCallArg.data.contrasenaHash).not.toBe(plainPassword);
    expect(
      await bcrypt.compare(plainPassword, createCallArg.data.contrasenaHash),
    ).toBe(true);
    expect(createCallArg.data.rol).toBe(Rol.EMPLEADO);
    expect(createCallArg.omit).toEqual({ contrasenaHash: true });

    // Contraseña nunca aparece en la respuesta
    expect(result).not.toHaveProperty('contrasena');
    expect(result).not.toHaveProperty('contrasenaHash');
    expect(result).not.toHaveProperty('contrasena_hash');
    expect(result.correo).toBe('empleado@funval.org');
    expect(result.rol).toBe(Rol.EMPLEADO);
  });

  it('rechaza con ConflictException claro si el correo ya está registrado', async () => {
    prismaMock.usuario.findUnique.mockResolvedValue({
      id: '550e8400-e29b-41d4-a716-446655440000',
      correo: 'empleado@funval.org',
    });

    await expect(
      authController.register({
        nombre: 'Juan Pérez',
        correo: 'empleado@funval.org',
        contrasena: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);

    expect(prismaMock.usuario.create).not.toHaveBeenCalled();
  });

  it('rechaza datos inválidos o incompletos mediante ValidationPipe + RegisterDto antes de tocar la BD', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        {
          nombre: '',
          correo: 'correo-invalido',
          contrasena: '123',
        },
        { type: 'body', metatype: RegisterDto },
      ),
    ).rejects.toThrow();

    await expect(
      pipe.transform(
        {
          nombre: 'Juan',
          correo: 'empleado@funval.org',
          contrasena: 'Password123!',
          rol: 'ADMIN',
        },
        { type: 'body', metatype: RegisterDto },
      ),
    ).rejects.toThrow();

    expect(prismaMock.usuario.findUnique).not.toHaveBeenCalled();
    expect(prismaMock.usuario.create).not.toHaveBeenCalled();
  });
});
