import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { GlobalExceptionFilter } from './common/filters/global-exception-filter';
import helmet from 'helmet';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { swaggerEnabled, trustProxyHops } from './common/http/server-options';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
  });
  // Behind a reverse proxy (Render), every request comes from the proxy's IP:
  // without this, rate limits are shared by all users. TRUST_PROXY is the number
  // of trusted proxy hops (e.g. 1 on Render); unset trusts none (direct exposure).
  const trustedHops = trustProxyHops(process.env.TRUST_PROXY);
  if (trustedHops > 0) app.set('trust proxy', trustedHops);
  app.use(helmet());
  const configuredOrigins = process.env.CORS_ORIGINS ?? process.env.CORS_ORIGIN;
  const allowedOrigins = (configuredOrigins ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({ origin: allowedOrigins, credentials: false });
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true
    })
  )
  if (swaggerEnabled(process.env)) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('JuriPredict API')
      .setDescription("API d'assistance juridique JuriPredict")
      .setVersion('0.1')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api-docs', app, document);
  }
  // HOST (optional) restricts the listening interface, e.g. 127.0.0.1 for a local
  // demo on a shared network; unset keeps the platform default (all interfaces).
  const host = process.env.HOST?.trim();
  if (host) {
    await app.listen(process.env.PORT ?? 3000, host);
  } else {
    await app.listen(process.env.PORT ?? 3000);
  }
}
void bootstrap();
