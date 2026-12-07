import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'drizzle-kit'

function readEnvLocal(key: string): string | undefined {
  const envPath = path.resolve(process.cwd(), '.env.local')
  if (!fs.existsSync(envPath)) return undefined
  const line = fs
    .readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .find((l) => l.startsWith(`${key}=`))
  return line ? line.split('=').slice(1).join('=').trim() : undefined
}

const directUrl =
  process.env.DATABASE_URL_UNPOOLED ||
  readEnvLocal('DATABASE_URL_UNPOOLED') ||
  process.env.DATABASE_URL ||
  readEnvLocal('DATABASE_URL') ||
  ''

export default defineConfig({
  dialect: 'postgresql',
  schema: './lib/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: directUrl,
  },
})
