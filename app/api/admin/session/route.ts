import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request, new NextResponse())
    return NextResponse.json(
      { isAdmin: Boolean(session.isAdmin) },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (error) {
    console.error('Session check error:', error)
    return NextResponse.json({ isAdmin: false }, { status: 200 })
  }
}
