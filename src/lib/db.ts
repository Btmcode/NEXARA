import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// Guard against a stale client cached on globalThis after `prisma generate`
// added models in dev: only reuse the cached instance when it exposes the
// newest schema (otherwise hot reload would keep serving pre-migration models).
const cachedClient =
  globalForPrisma.prisma && 'serverlessEndpoint' in globalForPrisma.prisma
    ? globalForPrisma.prisma
    : undefined

export const db =
  cachedClient ??
  new PrismaClient({
    log: ['error', 'warn'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db