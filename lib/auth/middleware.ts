import { NextRequest, NextResponse } from 'next/server'
import { getSession } from './session'

export async function requireAdminAuth(request: NextRequest) {
  const session = await getSession(request, new NextResponse())

  if (!session.isAdmin) {
    return NextResponse.json(
      { error: 'Akses ditolak. Harus login sebagai admin.' },
      { status: 401 }
    )
  }

  return null
}

export function createAdminRouteHandler(
  handler: (req: NextRequest) => Promise<NextResponse>
) {
  return async (req: NextRequest) => {
    const authError = await requireAdminAuth(req)
    if (authError) return authError

    return handler(req)
  }
}
