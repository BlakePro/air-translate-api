import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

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
  console.log(port);
  const httpsOptions = loadHttpsOptions();
  const app = await NestFactory.create(AppModule, httpsOptions ? { httpsOptions } : {});

  await app.listen(port, '0.0.0.0', () => {
    const protocol = httpsOptions ? 'https' : 'http';
    console.log(`\n🚀 Ready on ${protocol}://0.0.0.0:${port}`);
  });
})();
