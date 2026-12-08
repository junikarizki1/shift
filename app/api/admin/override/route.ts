import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { employees, overrides } from '@/lib/db/schema'
import { eq, and, gte, lte } from 'drizzle-orm'
import { createAdminRouteHandler } from '@/lib/auth/middleware'
import {
  isValidDateYMD,
  canAssignLeave,
  MAX_ANNUAL_LEAVE,
  ShiftType,
  Override,
} from '@/lib/utils/shift-calculator'

export const dynamic = 'force-dynamic'

const VALID_OVERRIDE_SHIFTS: ShiftType[] = ['P', 'S', 'OFF', 'CUTI']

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

      if (!VALID_OVERRIDE_SHIFTS.includes(shift)) {
        return NextResponse.json(
          { error: 'Shift harus P, S, OFF, atau CUTI' },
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

      if (typeof date !== 'string' || !isValidDateYMD(date)) {
        return NextResponse.json(
          { error: 'Format tanggal tidak valid. Gunakan format: YYYY-MM-DD' },
          { status: 400 }
        )
      }

      const existingEmployee = await db
        .select({ id: employees.id })
        .from(employees)
        .where(eq(employees.id, parsedEmployeeId))
        .limit(1)

      if (existingEmployee.length === 0) {
        return NextResponse.json(
          { error: 'Karyawan tidak ditemukan' },
          { status: 404 }
        )
      }

      // Enforce annual CUTI quota (max 12 per calendar year)
      if (shift === 'CUTI') {
        const year = date.slice(0, 4)
        const yearLeaveOverrides = await db
          .select()
          .from(overrides)
          .where(
            and(
              eq(overrides.employeeId, parsedEmployeeId),
              eq(overrides.shift, 'CUTI'),
              gte(overrides.date, `${year}-01-01`),
              lte(overrides.date, `${year}-12-31`)
            )
          )

        const mappedOverrides: Override[] = yearLeaveOverrides.map((o) => ({
          date: o.date,
          shift: o.shift as ShiftType,
          note: o.note || undefined,
        }))

        const quotaCheck = canAssignLeave(mappedOverrides, date, MAX_ANNUAL_LEAVE)
        if (!quotaCheck.allowed) {
          return NextResponse.json(
            {
              error: `Kuota cuti tahun ${year} untuk karyawan ini sudah mencapai batas maksimal ${MAX_ANNUAL_LEAVE} kali dalam setahun.`,
            },
            { status: 400 }
          )
        }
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

      if (!isValidDateYMD(date)) {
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
