import { NextRequest, NextResponse } from 'next/server'
import { verifyPin, checkRateLimit, validatePinFormat } from '@/lib/auth/pin'
import { getSession, jsonWithSessionCookies } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const sessionResponse = new NextResponse()
    const session = await getSession(request, sessionResponse)

    // Check rate limiting
    const rateLimitCheck = checkRateLimit(
      session.loginAttempts || 0,
      session.lastFailedAttempt
    )

    if (!rateLimitCheck.allowed) {
      return NextResponse.json(
        { error: rateLimitCheck.message },
        { status: 429 }
      )
    }

    const { pin } = await request.json()

    if (!pin) {
      return NextResponse.json(
        { error: 'PIN diperlukan' },
        { status: 400 }
      )
    }

    // Validate PIN format
    if (!validatePinFormat(pin)) {
      return NextResponse.json(
        { error: 'PIN harus 4-8 digit angka' },
        { status: 400 }
      )
    }

    // Verify PIN
    const isValid = await verifyPin(pin)

    if (isValid) {
      session.isAdmin = true
      session.loginAttempts = 0
      session.lastFailedAttempt = undefined
      await session.save()

      return jsonWithSessionCookies({ success: true }, { status: 200 }, sessionResponse)
    }

    // Increment failed attempts
    session.loginAttempts = (session.loginAttempts || 0) + 1
    session.lastFailedAttempt = Date.now()
    await session.save()

    const attemptsLeft = Math.max(0, 5 - session.loginAttempts)

    return jsonWithSessionCookies(
      {
        error: `PIN salah. Percobaan tersisa: ${attemptsLeft}`,
        attemptsLeft,
      },
      { status: 401 },
      sessionResponse
    )
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat login' },
      { status: 500 }
    )
  }
}
