import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule, ObserveInstrument } from './app.module.js';
import { GlobalExceptionFilter } from './prisma/global-exception.filter.js';
import { PrismaExceptionFilter } from './prisma/prisma-exception.filter.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });

  app.enableCors();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new GlobalExceptionFilter(), new PrismaExceptionFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Help Desk Interno API — FUNVAL')
    .setDescription(
      'API RESTful Backend para gestión interna de incidencias y requerimientos de soporte técnico (Roles: ADMIN, AGENTE, EMPLEADO).',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
    customJsStr: `
      setInterval(() => {
        const auth = localStorage.getItem('authorized');
        const root = document.querySelector('#swagger-ui');
        if (!root) return;
        let banner = document.getElementById('user-session-banner');
        if (!banner) {
          banner = document.createElement('div');
          banner.id = 'user-session-banner';
          banner.style.cssText = 'position:sticky;top:0;z-index:9999;width:100%;box-sizing:border-box;background:#1b1b1b;color:#fff;font-family:sans-serif;font-size:13px;padding:8px 20px;display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #333;box-shadow:0 2px 6px rgba(0,0,0,0.2);';
          root.prepend(banner);
        }
        if (auth) {
          try {
            const parsed = JSON.parse(auth);
            const token = parsed.bearer?.value;
            const payload = JSON.parse(atob(token.split('.')[1]));
            banner.style.borderBottomColor = '#49cc90';
            banner.innerHTML = '<span><strong style="color:#49cc90;">👤 Sesión activa</strong></span><span><strong>Rol:</strong> ' + (payload.rol ?? '-') + ' &nbsp;|&nbsp; <strong>ID:</strong> ' + (payload.sub ?? '-') + ' &nbsp;|&nbsp; <strong>Correo:</strong> ' + (payload.email ?? '-') + '</span>';
            return;
          } catch (e) {}
        }
        banner.style.borderBottomColor = '#333';
        banner.innerHTML = '<span>🔒 <strong>No autenticado</strong></span><span style="color:#aaa;">Inicia sesión en POST /auth/login y pega el token en Authorize</span>';
      }, 1000);
    `,
  });

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
