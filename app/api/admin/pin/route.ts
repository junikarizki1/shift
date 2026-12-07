import { NextRequest, NextResponse } from 'next/server'
import { createAdminRouteHandler } from '@/lib/auth/middleware'
import { saveAdminPin, validatePinFormat, verifyPin } from '@/lib/auth/pin'

export const dynamic = 'force-dynamic'

export async function PUT(request: NextRequest) {
  const handler = createAdminRouteHandler(async (req) => {
    try {
      const { currentPin, newPin } = await req.json()

      if (!currentPin || !newPin) {
        return NextResponse.json(
          { error: 'PIN saat ini dan PIN baru diperlukan' },
          { status: 400 }
        )
      }

      if (typeof currentPin !== 'string' || !validatePinFormat(currentPin)) {
        return NextResponse.json(
          { error: 'PIN saat ini harus 4-8 digit angka' },
          { status: 400 }
        )
      }

      if (typeof newPin !== 'string' || !validatePinFormat(newPin)) {
        return NextResponse.json(
          { error: 'PIN baru harus 4-8 digit angka' },
          { status: 400 }
        )
      }

      const isCurrentValid = await verifyPin(currentPin)
      if (!isCurrentValid) {
        return NextResponse.json(
          { error: 'PIN saat ini salah' },
          { status: 401 }
        )
      }

      await saveAdminPin(newPin)

      return NextResponse.json({ success: true })
    } catch (error) {
      console.error('Error updating admin PIN:', error)
      return NextResponse.json(
        { error: 'Terjadi kesalahan saat mengubah PIN admin' },
        { status: 500 }
      )
    }
  })

  return handler(request)
}
