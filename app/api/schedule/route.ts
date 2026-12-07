import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { employees, patterns, overrides } from '@/lib/db/schema'
import { eq, and, gte, lte, inArray } from 'drizzle-orm'
import {
  resolveShift,
  formatDateYMD,
  getDaysInMonth,
  Pattern,
  Override,
  ShiftType,
} from '@/lib/utils/shift-calculator'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const month = request.nextUrl.searchParams.get('month')

    if (!month) {
      return NextResponse.json(
        { error: 'Parameter month diperlukan (format: YYYY-MM)' },
        { status: 400 }
      )
    }

    const monthRegex = /^\d{4}-(0[1-9]|1[0-2])$/
    if (!monthRegex.test(month)) {
      return NextResponse.json(
        { error: 'Format bulan tidak valid. Gunakan format: YYYY-MM' },
        { status: 400 }
      )
    }

    const [year, monthNum] = month.split('-').map(Number)
    const daysInMonth = getDaysInMonth(year, monthNum)
    const startDateStr = formatDateYMD(year, monthNum, 1)
    const endDateStr = formatDateYMD(year, monthNum, daysInMonth)

    // Get active employees sorted by sortOrder
    const activeEmployees = await db
      .select()
      .from(employees)
      .where(eq(employees.active, true))
      .orderBy(employees.sortOrder, employees.id)

    if (activeEmployees.length === 0) {
      const emptySchedule = Array.from({ length: daysInMonth }, (_, i) => ({
        date: formatDateYMD(year, monthNum, i + 1),
        shifts: [],
      }))

      return NextResponse.json(
        {
          month,
          employees: [],
          schedule: emptySchedule,
          totalDays: daysInMonth,
        },
        { headers: { 'Cache-Control': 'no-store' } }
      )
    }

    const employeeIds = activeEmployees.map(e => e.id)

    // Fetch applicable patterns and month overrides in parallel
    const [allPatterns, monthOverrides] = await Promise.all([
      db
        .select()
        .from(patterns)
        .where(
          and(
            inArray(patterns.employeeId, employeeIds),
            lte(patterns.effectiveFrom, endDateStr)
          )
        )
        .orderBy(patterns.effectiveFrom),
      db
        .select()
        .from(overrides)
        .where(
          and(
            inArray(overrides.employeeId, employeeIds),
            gte(overrides.date, startDateStr),
            lte(overrides.date, endDateStr)
          )
        ),
    ])

    // Group patterns and overrides by employeeId
    const patternsByEmployee = new Map<number, Pattern[]>()
    for (const p of allPatterns) {
      const list = patternsByEmployee.get(p.employeeId) ?? []
      list.push({
        effectiveFrom: p.effectiveFrom,
        cycleStartDate: p.cycleStartDate,
        pattern: p.pattern as ShiftType[],
      })
      patternsByEmployee.set(p.employeeId, list)
    }

    const overridesByEmployee = new Map<number, Override[]>()
    for (const o of monthOverrides) {
      const list = overridesByEmployee.get(o.employeeId) ?? []
      list.push({
        date: o.date,
        shift: o.shift as ShiftType,
        note: o.note || undefined,
      })
      overridesByEmployee.set(o.employeeId, list)
    }

    // Build schedule per day
    const schedule = []
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = formatDateYMD(year, monthNum, day)
      const shifts = activeEmployees.map(employee => {
        const employeePatterns = patternsByEmployee.get(employee.id) ?? []
        const employeeOverrides = overridesByEmployee.get(employee.id) ?? []
        const resolved = resolveShift(dateStr, employeePatterns, employeeOverrides)

        return {
          employeeId: employee.id,
          shift: resolved.shift,
          source: resolved.source,
          note: resolved.note,
        }
      })

      schedule.push({
        date: dateStr,
        shifts,
      })
    }

    return NextResponse.json(
      {
        month,
        employees: activeEmployees,
        schedule,
        totalDays: daysInMonth,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (error) {
    console.error('Error fetching schedule:', error)
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat mengambil jadwal' },
      { status: 500 }
    )
  }
}
