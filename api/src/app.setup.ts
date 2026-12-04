import { INestApplication, StandardSchemaValidationPipe, VersioningType } from '@nestjs/common'
import type { NestExpressApplication } from '@nestjs/platform-express'
import cookieParser from 'cookie-parser'
import { Logger } from 'nestjs-pino'
import { ENV, Env } from './config/env.js'

/** main.ts va e2e testlar uchun BIR XIL sozlama (12-bob: configureApp). */
export function configureApp(app: INestApplication) {
  const env = app.get<Env>(ENV)
  const express = app as NestExpressApplication
  express.useLogger(app.get(Logger))
  express.set('trust proxy', parseTrustProxy(env.TRUST_PROXY))
  express.disable('x-powered-by')
  express.useBodyParser('json', { limit: '512kb' })
  app.use(cookieParser())
  app.setGlobalPrefix('api')
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' })
  app.useGlobalPipes(new StandardSchemaValidationPipe())
  app.useSecurityHeaders({
    contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    // nginx’dagi bilan bir xil: subdomenlarga tarqatmaymiz (domen egasining boshqa servislari buzilmasin)
    strictTransportSecurity: { maxAge: 31536000, includeSubDomains: false },
  })
  app.enableCsrfProtection({ trustedOrigins: env.CORS_ORIGINS })
  if (env.CORS_ORIGINS.length) app.enableCors({ origin: env.CORS_ORIGINS, credentials: true, maxAge: 600 })
  app.enableShutdownHooks()
  return app
}

function parseTrustProxy(v: string): boolean | number | string {
  if (v === 'true') return true
  if (v === 'false') return false
  if (/^\d+$/.test(v)) return Number(v)
  return v
}
