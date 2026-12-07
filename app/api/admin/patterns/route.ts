import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { employees, patterns } from '@/lib/db/schema'
import { eq, and, desc } from 'drizzle-orm'
import { createAdminRouteHandler } from '@/lib/auth/middleware'
import { isValidDateYMD, ShiftType } from '@/lib/utils/shift-calculator'

export const dynamic = 'force-dynamic'

const VALID_SHIFTS: ShiftType[] = ['P', 'S', 'OFF']

export async function GET(request: NextRequest) {
  const handler = createAdminRouteHandler(async (req) => {
    try {
      const searchParams = req.nextUrl.searchParams
      const employeeIdParam =
        searchParams.get('employee_id') ?? searchParams.get('employeeId')

      if (!employeeIdParam) {
        return NextResponse.json(
          { error: 'Parameter employee_id diperlukan' },
          { status: 400 }
        )
      }

      const employeeId = Number(employeeIdParam)
      if (!Number.isInteger(employeeId) || employeeId <= 0) {
        return NextResponse.json(
          { error: 'employee_id tidak valid' },
          { status: 400 }
        )
      }

      const employeePatterns = await db
        .select()
        .from(patterns)
        .where(eq(patterns.employeeId, employeeId))
        .orderBy(desc(patterns.effectiveFrom), desc(patterns.id))

      return NextResponse.json(
        { patterns: employeePatterns },
        { headers: { 'Cache-Control': 'no-store' } }
      )
    } catch (error) {
      console.error('Error fetching patterns:', error)
      return NextResponse.json(
        { error: 'Terjadi kesalahan saat mengambil riwayat pola' },
        { status: 500 }
      )
    }
  })

  return handler(request)
}

export async function POST(request: NextRequest) {
  const handler = createAdminRouteHandler(async (req) => {
    try {
      const body = await req.json()
      const rawEmployeeId = body.employeeId ?? body.employee_id
      const effectiveFrom = body.effectiveFrom ?? body.effective_from
      const cycleStartDate = body.cycleStartDate ?? body.cycle_start_date
      const pattern = body.pattern

      const employeeId = Number(rawEmployeeId)
      if (!Number.isInteger(employeeId) || employeeId <= 0) {
        return NextResponse.json(
          { error: 'Karyawan harus dipilih' },
          { status: 400 }
        )
      }

      if (typeof effectiveFrom !== 'string' || !isValidDateYMD(effectiveFrom)) {
        return NextResponse.json(
          { error: 'Tanggal berlaku mulai tidak valid (format: YYYY-MM-DD)' },
          { status: 400 }
        )
      }

      if (typeof cycleStartDate !== 'string' || !isValidDateYMD(cycleStartDate)) {
        return NextResponse.json(
          { error: 'Tanggal mulai siklus tidak valid (format: YYYY-MM-DD)' },
          { status: 400 }
        )
      }

      if (
        !Array.isArray(pattern) ||
        pattern.length !== 6 ||
        !pattern.every((s): s is ShiftType => VALID_SHIFTS.includes(s))
      ) {
        return NextResponse.json(
          { error: 'Pola harus berisi tepat 6 elemen dari P, S, atau OFF' },
          { status: 400 }
        )
      }

      const existingEmployee = await db
        .select({ id: employees.id })
        .from(employees)
        .where(eq(employees.id, employeeId))
        .limit(1)

      if (existingEmployee.length === 0) {
        return NextResponse.json(
          { error: 'Karyawan tidak ditemukan' },
          { status: 404 }
        )
      }

      const duplicate = await db
        .select({ id: patterns.id })
        .from(patterns)
        .where(
          and(
            eq(patterns.employeeId, employeeId),
            eq(patterns.effectiveFrom, effectiveFrom)
          )
        )
        .limit(1)

      if (duplicate.length > 0) {
        return NextResponse.json(
          {
            error:
              'Sudah ada versi pola yang berlaku mulai tanggal tersebut. Pilih tanggal lain atau hapus versi yang ada.',
          },
          { status: 409 }
        )
      }

      const [inserted] = await db
        .insert(patterns)
        .values({
          employeeId,
          effectiveFrom,
          cycleStartDate,
          pattern,
        })
        .returning()

      return NextResponse.json(
        { success: true, pattern: inserted },
        { status: 201 }
      )
    } catch (error) {
      console.error('Error saving pattern:', error)
      return NextResponse.json(
        { error: 'Terjadi kesalahan saat menyimpan pola' },
        { status: 500 }
      )
    }
  })

  return handler(request)
}

export async function DELETE(request: NextRequest) {
  const handler = createAdminRouteHandler(async (req) => {
    try {
      const idParam = req.nextUrl.searchParams.get('id')
      const patternId = Number(idParam)

      if (!idParam || !Number.isInteger(patternId) || patternId <= 0) {
        return NextResponse.json(
          { error: 'ID pola tidak valid' },
          { status: 400 }
        )
      }

      const deleted = await db
        .delete(patterns)
        .where(eq(patterns.id, patternId))
        .returning()

      if (deleted.length === 0) {
        return NextResponse.json(
          { error: 'Versi pola tidak ditemukan' },
          { status: 404 }
        )
      }

      return NextResponse.json({ success: true })
    } catch (error) {
      console.error('Error deleting pattern:', error)
      return NextResponse.json(
        { error: 'Terjadi kesalahan saat menghapus pola' },
        { status: 500 }
      )
    }
  })

  return handler(request)
}
