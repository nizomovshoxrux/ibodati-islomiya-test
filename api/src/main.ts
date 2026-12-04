import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module.js'
import { configureApp } from './app.setup.js'
import { ENV, Env } from './config/env.js'

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true, bodyParser: false })
  configureApp(app)
  const env = app.get<Env>(ENV)
  await app.listen(env.PORT, '0.0.0.0')
}

bootstrap().catch(err => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
