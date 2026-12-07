import bcrypt from 'bcrypt'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { settings } from '@/lib/db/schema'

const MAX_LOGIN_ATTEMPTS = 5
const LOCKOUT_DURATION = 15 * 60 * 1000 // 15 minutes in milliseconds
export const ADMIN_PIN_SETTING_KEY = 'admin_pin_hash'

export async function getStoredPinHash(): Promise<string | null> {
  try {
    const rows = await db
      .select({ value: settings.value })
      .from(settings)
      .where(eq(settings.key, ADMIN_PIN_SETTING_KEY))
      .limit(1)

    if (rows.length > 0 && rows[0].value) {
      return rows[0].value
    }
  } catch (error) {
    console.error('Error reading admin PIN from settings table:', error)
  }

  return process.env.ADMIN_PIN_HASH || null
}

export async function verifyPin(inputPin: string): Promise<boolean> {
  const storedHash = await getStoredPinHash()

  if (!storedHash) {
    console.error('Admin PIN hash not configured in settings or ADMIN_PIN_HASH')
    return false
  }

  if (!validatePinFormat(inputPin)) {
    return false
  }

  try {
    return await bcrypt.compare(inputPin, storedHash)
  } catch (error) {
    console.error('Error verifying PIN:', error)
    return false
  }
}

export async function hashPin(pin: string): Promise<string> {
  if (!validatePinFormat(pin)) {
    throw new Error('PIN harus 4-8 digit angka')
  }

  const saltRounds = 10
  return await bcrypt.hash(pin, saltRounds)
}

export async function saveAdminPin(newPin: string): Promise<void> {
  const newHash = await hashPin(newPin)

  await db
    .insert(settings)
    .values({
      key: ADMIN_PIN_SETTING_KEY,
      value: newHash,
    })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: newHash },
    })
}

export function checkRateLimit(
  loginAttempts: number,
  lastFailedAttempt: number | undefined
): { allowed: boolean; message?: string } {
  const now = Date.now()

  if (lastFailedAttempt && now - lastFailedAttempt > LOCKOUT_DURATION) {
    return { allowed: true }
  }

  if (loginAttempts >= MAX_LOGIN_ATTEMPTS) {
    const timeLeft = lastFailedAttempt
      ? Math.ceil((LOCKOUT_DURATION - (now - lastFailedAttempt)) / 60000)
      : 15

    return {
      allowed: false,
      message: `Terlalu banyak percobaan login. Tunggu ${timeLeft} menit.`,
    }
  }

  return { allowed: true }
}

export function validatePinFormat(pin: string): boolean {
  return /^\d{4,8}$/.test(pin)
}
