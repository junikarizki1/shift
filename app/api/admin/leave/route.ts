import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { employees, overrides } from '@/lib/db/schema'
import { eq, and, gte, lte, inArray, asc } from 'drizzle-orm'
import { createAdminRouteHandler } from '@/lib/auth/middleware'
import {
  isValidDateYMD,
  getAnnualLeaveSummary,
  getJakartaToday,
  MAX_ANNUAL_LEAVE,
  Override,
  ShiftType,
} from '@/lib/utils/shift-calculator'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const handler = createAdminRouteHandler(async (req) => {
    try {
      const yearParam = req.nextUrl.searchParams.get('year')
      const defaultYear = Number(getJakartaToday().slice(0, 4))
      const year = yearParam ? Number(yearParam) : defaultYear

      if (!Number.isInteger(year) || year < 2000 || year > 2100) {
        return NextResponse.json(
          { error: 'Tahun tidak valid' },
          { status: 400 }
        )
      }

      const activeEmployees = await db
        .select()
        .from(employees)
        .where(eq(employees.active, true))
        .orderBy(asc(employees.sortOrder), asc(employees.id))

      if (activeEmployees.length === 0) {
        return NextResponse.json(
          { year, maxLeavePerYear: MAX_ANNUAL_LEAVE, employees: [] },
          { headers: { 'Cache-Control': 'no-store' } }
        )
      }

      const employeeIds = activeEmployees.map((e) => e.id)
      const leaveRows = await db
        .select()
        .from(overrides)
        .where(
          and(
            inArray(overrides.employeeId, employeeIds),
            eq(overrides.shift, 'CUTI'),
            gte(overrides.date, `${year}-01-01`),
            lte(overrides.date, `${year}-12-31`)
          )
        )

      const byEmployee = new Map<number, Override[]>()
      for (const row of leaveRows) {
        const list = byEmployee.get(row.employeeId) ?? []
        list.push({
          date: row.date,
          shift: row.shift as ShiftType,
          note: row.note || undefined,
        })
        byEmployee.set(row.employeeId, list)
      }

      const summary = activeEmployees.map((emp) => ({
        id: emp.id,
        name: emp.name,
        ...getAnnualLeaveSummary(byEmployee.get(emp.id) ?? [], year, MAX_ANNUAL_LEAVE),
      }))

      return NextResponse.json(
        {
          year,
          maxLeavePerYear: MAX_ANNUAL_LEAVE,
          employees: summary,
        },
        { headers: { 'Cache-Control': 'no-store' } }
      )
    } catch (error) {
      console.error('Error fetching leave summary:', error)
      return NextResponse.json(
        { error: 'Terjadi kesalahan saat mengambil data cuti' },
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
      const employeeId = Number(body.employeeId)
      const rawDates: unknown = body.dates ?? (body.date ? [body.date] : [])
      const trimmedNote = typeof body.note === 'string' ? body.note.trim() : undefined

      if (!Number.isInteger(employeeId) || employeeId <= 0) {
        return NextResponse.json(
          { error: 'Karyawan harus dipilih' },
          { status: 400 }
        )
      }

      if (!Array.isArray(rawDates) || rawDates.length === 0) {
        return NextResponse.json(
          { error: 'Pilih minimal 1 tanggal cuti' },
          { status: 400 }
        )
      }

      const uniqueDates = Array.from(
        new Set(
          rawDates.filter((d): d is string => typeof d === 'string' && isValidDateYMD(d))
        )
      ).sort()

      if (uniqueDates.length !== rawDates.length) {
        return NextResponse.json(
          { error: 'Ada format tanggal yang tidak valid (gunakan YYYY-MM-DD)' },
          { status: 400 }
        )
      }

      if (uniqueDates.length > MAX_ANNUAL_LEAVE) {
        return NextResponse.json(
          { error: `Maksimal pengajuan cuti sekaligus adalah ${MAX_ANNUAL_LEAVE} hari` },
          { status: 400 }
        )
      }

      if (trimmedNote && trimmedNote.length > 100) {
        return NextResponse.json(
          { error: 'Catatan maksimal 100 karakter' },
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

      // Group requested dates by year and verify each year stays <= MAX_ANNUAL_LEAVE
      const datesByYear = new Map<string, string[]>()
      for (const date of uniqueDates) {
        const year = date.slice(0, 4)
        const list = datesByYear.get(year) ?? []
        list.push(date)
        datesByYear.set(year, list)
      }

      for (const [year, datesInYear] of Array.from(datesByYear.entries())) {
        const existingYearLeaves = await db
          .select({ date: overrides.date })
          .from(overrides)
          .where(
            and(
              eq(overrides.employeeId, employeeId),
              eq(overrides.shift, 'CUTI'),
              gte(overrides.date, `${year}-01-01`),
              lte(overrides.date, `${year}-12-31`)
            )
          )

        const mergedLeaveDates = new Set(existingYearLeaves.map((r) => r.date))
        for (const d of datesInYear) {
          mergedLeaveDates.add(d)
        }

        if (mergedLeaveDates.size > MAX_ANNUAL_LEAVE) {
          const remaining = Math.max(0, MAX_ANNUAL_LEAVE - existingYearLeaves.length)
          return NextResponse.json(
            {
              error: `Kuota cuti tahun ${year} tidak mencukupi. Sisa kuota: ${remaining} dari ${MAX_ANNUAL_LEAVE} hari.`,
            },
            { status: 400 }
          )
        }
      }

      const finalNote = trimmedNote || 'Cuti disetujui admin'
      const now = new Date()

      for (const date of uniqueDates) {
        await db
          .insert(overrides)
          .values({
            employeeId,
            date,
            shift: 'CUTI',
            note: finalNote,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [overrides.employeeId, overrides.date],
            set: {
              shift: 'CUTI',
              note: finalNote,
              updatedAt: now,
            },
          })
      }

      return NextResponse.json({
        success: true,
        assignedDates: uniqueDates,
      })
    } catch (error) {
      console.error('Error assigning leave:', error)
      return NextResponse.json(
        { error: 'Terjadi kesalahan saat menyimpan cuti' },
        { status: 500 }
      )
    }
  })

  return handler(request)
}
