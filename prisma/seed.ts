import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { Rol } from '../src/generated/prisma/enums.js';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE usuarios RESTART IDENTITY CASCADE',
  );

  const contrasenaHash = await bcrypt.hash('pass1234', 10);

  const usuarios = [
    {
      nombre: 'Administrador FUNVAL',
      correo: 'admin@funval.org',
      contrasenaHash,
      rol: Rol.ADMIN,
      activo: true,
    },
    {
      nombre: 'Agente Soporte',
      correo: 'agente@funval.org',
      contrasenaHash,
      rol: Rol.AGENTE,
      activo: true,
    },
    {
      nombre: 'Empleado Prueba',
      correo: 'empleado@funval.org',
      contrasenaHash,
      rol: Rol.EMPLEADO,
      activo: true,
    },
  ];

  for (const usuario of usuarios) {
    await prisma.usuario.upsert({
      where: { correo: usuario.correo },
      update: {
        nombre: usuario.nombre,
        contrasenaHash: usuario.contrasenaHash,
        rol: usuario.rol,
        activo: usuario.activo,
      },
      create: usuario,
    });
  }

  console.log('Seed de usuarios completado exitosamente.');
}

main()
  .catch((error) => {
    console.error('Error ejecutando seed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
