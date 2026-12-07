import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { overrides } from '@/lib/db/schema'
import { eq, and } from 'drizzle-orm'
import { createAdminRouteHandler } from '@/lib/auth/middleware'

export const dynamic = 'force-dynamic'

const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

export async function PUT(request: NextRequest) {
  const handler = createAdminRouteHandler(async (req) => {
    try {
      const { employeeId, date, shift, note } = await req.json()
      const parsedEmployeeId = Number(employeeId)

      if (!Number.isInteger(parsedEmployeeId) || parsedEmployeeId <= 0 || !date || !shift) {
        return NextResponse.json(
          { error: 'employeeId, date, dan shift diperlukan' },
          { status: 400 }
        )
      }

      if (!['P', 'S', 'OFF'].includes(shift)) {
        return NextResponse.json(
          { error: 'Shift harus P, S, atau OFF' },
          { status: 400 }
        )
      }

      const trimmedNote = typeof note === 'string' ? note.trim() : undefined
      if (trimmedNote && trimmedNote.length > 100) {
        return NextResponse.json(
          { error: 'Catatan maksimal 100 karakter' },
          { status: 400 }
        )
      }

      if (typeof date !== 'string' || !DATE_REGEX.test(date)) {
        return NextResponse.json(
          { error: 'Format tanggal tidak valid. Gunakan format: YYYY-MM-DD' },
          { status: 400 }
        )
      }

      const existingOverride = await db
        .select()
        .from(overrides)
        .where(
          and(
            eq(overrides.employeeId, parsedEmployeeId),
            eq(overrides.date, date)
          )
        )
        .limit(1)

      if (existingOverride.length > 0) {
        await db
          .update(overrides)
          .set({
            shift,
            note: trimmedNote || null,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(overrides.employeeId, parsedEmployeeId),
              eq(overrides.date, date)
            )
          )
      } else {
        await db.insert(overrides).values({
          employeeId: parsedEmployeeId,
          date,
          shift,
          note: trimmedNote || null,
          updatedAt: new Date(),
        })
      }

      return NextResponse.json({ success: true })
    } catch (error) {
      console.error('Error saving override:', error)
      return NextResponse.json(
        { error: 'Terjadi kesalahan saat menyimpan override' },
        { status: 500 }
      )
    }
  })

  return handler(request)
}

export async function DELETE(request: NextRequest) {
  const handler = createAdminRouteHandler(async (req) => {
    try {
      const searchParams = req.nextUrl.searchParams
      const employeeIdParam = searchParams.get('employeeId')
      const date = searchParams.get('date')

      if (!employeeIdParam || !date) {
        return NextResponse.json(
          { error: 'employeeId dan date diperlukan sebagai query parameter' },
          { status: 400 }
        )
      }

      const parsedEmployeeId = Number(employeeIdParam)
      if (!Number.isInteger(parsedEmployeeId) || parsedEmployeeId <= 0) {
        return NextResponse.json(
          { error: 'employeeId tidak valid' },
          { status: 400 }
        )
      }

      if (!DATE_REGEX.test(date)) {
        return NextResponse.json(
          { error: 'Format tanggal tidak valid. Gunakan format: YYYY-MM-DD' },
          { status: 400 }
        )
      }

      const result = await db
        .delete(overrides)
        .where(
          and(
            eq(overrides.employeeId, parsedEmployeeId),
            eq(overrides.date, date)
          )
        )
        .returning()

      if (result.length === 0) {
        return NextResponse.json(
          { error: 'Override tidak ditemukan' },
          { status: 404 }
        )
      }

      return NextResponse.json({ success: true })
    } catch (error) {
      console.error('Error deleting override:', error)
      return NextResponse.json(
        { error: 'Terjadi kesalahan saat menghapus override' },
        { status: 500 }
      )
    }
  })

  return handler(request)
}
