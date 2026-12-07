import { NextRequest, NextResponse } from 'next/server'
import { getSession, jsonWithSessionCookies } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const sessionResponse = new NextResponse()
    const session = await getSession(request, sessionResponse)

    session.destroy()

    return jsonWithSessionCookies({ success: true }, { status: 200 }, sessionResponse)
  } catch (error) {
    console.error('Logout error:', error)
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat logout' },
      { status: 500 }
    )
  }
}
