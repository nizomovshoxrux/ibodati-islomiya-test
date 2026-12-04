import swc from 'unplugin-swc'
import { defineConfig } from 'vitest/config'

const TEST_DB = process.env.TEST_DATABASE_URL ?? 'postgres://qollanma:qollanma@127.0.0.1:5432/qollanma_test'

export default defineConfig({
  // Nest DI dekorator metadata’siga tayanadi — esbuild uni bermaydi, shuning uchun SWC
  plugins: [swc.vite({ module: { type: 'es6' }, jsc: { target: 'es2023', parser: { syntax: 'typescript', decorators: true }, transform: { legacyDecorator: true, decoratorMetadata: true } } })],
  test: {
    environment: 'node',
    include: ['test/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
    globalSetup: ['test/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: TEST_DB,
      JWT_SECRET: 'test-secret-test-secret-test-secret-0123456789',
      COOKIE_SECURE: 'true',
      TRUST_PROXY: 'loopback',
      LOG_LEVEL: 'silent',
      CORS_ORIGINS: 'https://app.qollanma.test',
    },
  },
})
