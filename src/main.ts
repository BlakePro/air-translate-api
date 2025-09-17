import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { FastifyAdapter, NestFastifyApplication, } from '@nestjs/platform-fastify';

const loadHttpsOptions = () => {
  const keyPath = process.env.SSL_KEY_PATH;
  const certPath = process.env.SSL_CERT_PATH;
  if (!keyPath || !certPath) return null;
  const opts: {
    key: Buffer | string;
    cert: Buffer | string;
    ca?: Buffer | string;
    passphrase?: string;
  } = {
    key: readFileSync(resolve(keyPath)),
    cert: readFileSync(resolve(certPath)),
  };

  if (process.env.SSL_CA_PATH) opts.ca = readFileSync(resolve(process.env.SSL_CA_PATH));
  if (process.env.SSL_PASSPHRASE) opts.passphrase = process.env.SSL_PASSPHRASE;

  return opts;
};

(async () => {
  const port = Number(process.env.APP_PORT);
  console.log(process.env)

  const origin = [
    "'self'",
    'http://localhost:3000',
    'https://air-translate-app.vercel.app'
  ];

  // FASTIFY
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      bodyLimit: Number(process.env.BODY_LIMIT),
      trustProxy: true,
      ...(process?.env?.SSL_KEY_PATH ? { https: loadHttpsOptions() } : {}),
    }),
  );

  // CORS
  app.enableCors({
    origin: origin,
    credentials: true,
    methods: ['GET', 'POST'],
  });

  await app.listen(port, '0.0.0.0', () => {
    console.log(`\n🚀 Ready on http://0.0.0.0:${port}`);
  });
})();

