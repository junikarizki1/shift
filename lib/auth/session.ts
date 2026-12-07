import { getIronSession } from 'iron-session/edge'
import { NextRequest, NextResponse } from 'next/server'

declare module 'iron-session' {
  interface IronSessionData {
    isAdmin?: boolean
    loginAttempts?: number
    lastFailedAttempt?: number
  }
}

const THIRTY_DAYS_IN_SECONDS = 30 * 24 * 60 * 60

export const sessionOptions = {
  password: process.env.SESSION_SECRET!,
  cookieName: 'shift-admin-session',
  ttl: THIRTY_DAYS_IN_SECONDS,
  cookieOptions: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax' as const,
    maxAge: THIRTY_DAYS_IN_SECONDS,
    path: '/',
  },
}

/**
 * Retrieve the IronSession for an incoming request and mutable response.
 */
export async function getSession(request: NextRequest, response: NextResponse) {
  return getIronSession(request, response, sessionOptions)
}

/**
 * Build a JSON NextResponse while preserving Set-Cookie headers written onto sessionResponse.
 */
export function jsonWithSessionCookies(
  data: unknown,
  init: ResponseInit | undefined,
  sessionResponse: NextResponse
) {
  const jsonResponse = NextResponse.json(data, init)
  sessionResponse.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') {
      jsonResponse.headers.append('set-cookie', value)
    }
  })
  return jsonResponse
}
