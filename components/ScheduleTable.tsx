'use client'

import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import {
  X,
  Table2,
  ListChecks,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Sun,
  Sunset,
  Coffee,
  CalendarCheck2,
  MessageSquareText,
  Sparkles,
} from 'lucide-react'
import EditShiftModal from './EditShiftModal'
import {
  formatDateYMD,
  getDayOfWeekUTC,
  getDaysInMonth,
  getJakartaToday,
  LeaveUsageSummary,
  MAX_ANNUAL_LEAVE,
  ShiftType,
} from '@/lib/utils/shift-calculator'

interface Employee {
  id: number
  name: string
  sortOrder: number
  active: boolean
}

interface DayShiftItem {
  employeeId: number
  shift: ShiftType | null
  source: 'pattern' | 'override' | 'none'
  note?: string
}

interface DaySchedule {
  date: string
  shifts: DayShiftItem[]
}

interface ScheduleApiResponse {
  month: string
  year: number
  maxLeavePerYear: number
  leaveSummary: Record<number, LeaveUsageSummary>
  employees: Employee[]
  schedule: DaySchedule[]
  totalDays: number
  error?: string
}

interface DayInfo {
  date: string
  dayNumber: number
  dayName: string
  dayOfWeek: number
  isToday: boolean
  isSunday: boolean
}

interface ScheduleTableProps {
  month: string // YYYY-MM
  isAdmin: boolean
  refreshKey?: number
}

type ViewMode = 'table' | 'daily' | 'calendar'

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const FULL_DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function buildMonthDays(month: string, todayStr: string): DayInfo[] {
  const [year, monthNum] = month.split('-').map(Number)
  if (!year || !monthNum) return []

  const totalDays = getDaysInMonth(year, monthNum)
  const daysArray: DayInfo[] = []

  for (let day = 1; day <= totalDays; day++) {
    const date = formatDateYMD(year, monthNum, day)
    const dayOfWeek = getDayOfWeekUTC(date)

    daysArray.push({
      date,
      dayNumber: day,
      dayName: DAY_NAMES[dayOfWeek],
      dayOfWeek,
      isToday: date === todayStr,
      isSunday: dayOfWeek === 0,
    })
  }

  return daysArray
}

function formatFullIndoDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr
  const [y, m, d] = dateStr.split('-').map(Number)
  const dow = getDayOfWeekUTC(dateStr)
  return `${FULL_DAY_NAMES[dow]}, ${d} ${MONTH_SHORT[m - 1]} ${y}`
}

function getShiftMeta(shift: ShiftType | null | undefined) {
  switch (shift) {
    case 'P':
      return {
        label: 'P',
        fullLabel: 'Pagi',
        hours: '07.00 - 15.00',
        cellBg: 'bg-amber-50/90 hover:bg-amber-100/90',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
        solidClass: 'bg-amber-400/25 text-amber-950 border-amber-300/80',
        icon: Sun,
      }
    case 'S':
      return {
        label: 'S',
        fullLabel: 'Siang',
        hours: '14.00 - 22.00',
        cellBg: 'bg-sky-50/90 hover:bg-sky-100/90',
        badgeClass: 'bg-sky-100 text-sky-900 border-sky-300',
        solidClass: 'bg-sky-400/20 text-sky-950 border-sky-300/80',
        icon: Sunset,
      }
    case 'OFF':
      return {
        label: 'OFF',
        fullLabel: 'Off',
        hours: 'Libur siklus',
        cellBg: 'bg-rose-50/90 hover:bg-rose-100/90',
        badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
        solidClass: 'bg-rose-400/20 text-rose-950 border-rose-300/80',
        icon: Coffee,
      }
    case 'CUTI':
      return {
        label: 'CUTI',
        fullLabel: 'Cuti',
        hours: 'Disetujui admin',
        cellBg: 'bg-emerald-50/95 hover:bg-emerald-100/95',
        badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
        solidClass: 'bg-emerald-500/20 text-emerald-950 border-emerald-300/90',
        icon: CalendarCheck2,
      }
    default:
      return {
        label: '-',
        fullLabel: 'Belum diatur',
        hours: '-',
        cellBg: 'bg-slate-50 hover:bg-slate-100',
        badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
        solidClass: 'bg-slate-100 text-slate-500 border-slate-200',
        icon: Coffee,
      }
  }
}

export default function ScheduleTable({
  month,
  isAdmin,
  refreshKey = 0,
}: ScheduleTableProps) {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [shiftMap, setShiftMap] = useState<Map<string, DayShiftItem>>(new Map())
  const [leaveSummaryMap, setLeaveSummaryMap] = useState<Record<number, LeaveUsageSummary>>({})
  const [maxLeavePerYear, setMaxLeavePerYear] = useState<number>(MAX_ANNUAL_LEAVE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [viewMode, setViewMode] = useState<ViewMode>('table')
  const todayStr = getJakartaToday()
  const days = useMemo(() => buildMonthDays(month, todayStr), [month, todayStr])

  const [selectedDailyDate, setSelectedDailyDate] = useState<string>(() => {
    return todayStr.startsWith(month) ? todayStr : `${month}-01`
  })
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(null)

  const todayHeaderRef = useRef<HTMLTableCellElement | null>(null)
  const dailyStripRef = useRef<HTMLDivElement | null>(null)
  const dailyChipActiveRef = useRef<HTMLButtonElement | null>(null)

  const [editModal, setEditModal] = useState<{
    isOpen: boolean
    employeeId: number | null
    employeeName: string
    date: string
    currentShift: ShiftType | null
    currentNote?: string
    hasOverride: boolean
  }>({
    isOpen: false,
    employeeId: null,
    employeeName: '',
    date: '',
    currentShift: null,
    hasOverride: false,
  })

  const [noteModal, setNoteModal] = useState<{
    isOpen: boolean
    employeeName: string
    date: string
    shift: ShiftType | null
    note: string
  }>({
    isOpen: false,
    employeeName: '',
    date: '',
    shift: null,
    note: '',
  })

  useEffect(() => {
    setSelectedDailyDate(todayStr.startsWith(month) ? todayStr : `${month}-01`)
  }, [month, todayStr])

  const fetchSchedule = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch(`/api/schedule?month=${encodeURIComponent(month)}`, {
        cache: 'no-store',
      })
      const data: ScheduleApiResponse = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Gagal memuat jadwal')
      }

      const nextMap = new Map<string, DayShiftItem>()
      for (const day of data.schedule) {
        for (const item of day.shifts) {
          nextMap.set(`${item.employeeId}-${day.date}`, item)
        }
      }

      setEmployees(data.employees)
      setShiftMap(nextMap)
      setLeaveSummaryMap(data.leaveSummary || {})
      setMaxLeavePerYear(data.maxLeavePerYear || MAX_ANNUAL_LEAVE)
      setSelectedEmployeeId((prev) => {
        if (prev && data.employees.some((e) => e.id === prev)) return prev
        return data.employees[0]?.id ?? null
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat jadwal')
    } finally {
      setLoading(false)
    }
  }, [month])

  useEffect(() => {
    fetchSchedule()
  }, [fetchSchedule, refreshKey])

  useEffect(() => {
    if (!loading && viewMode === 'table' && todayHeaderRef.current) {
      todayHeaderRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      })
    }
    if (!loading && viewMode === 'daily' && dailyStripRef.current && dailyChipActiveRef.current) {
      const container = dailyStripRef.current
      const chip = dailyChipActiveRef.current
      const targetLeft = chip.offsetLeft - container.clientWidth / 2 + chip.clientWidth / 2
      container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' })
    }
  }, [loading, month, viewMode, selectedDailyDate])

  const getShiftForCell = useCallback(
    (employeeId: number, date: string): DayShiftItem | undefined => {
      return shiftMap.get(`${employeeId}-${date}`)
    },
    [shiftMap]
  )

  const handleCellClick = (employeeId: number, date: string) => {
    const employee = employees.find((e) => e.id === employeeId)
    const cellShift = getShiftForCell(employeeId, date)

    if (!isAdmin) {
      if (cellShift?.note) {
        setNoteModal({
          isOpen: true,
          employeeName: employee?.name || '',
          date,
          shift: cellShift.shift,
          note: cellShift.note,
        })
      }
      return
    }

    setEditModal({
      isOpen: true,
      employeeId,
      employeeName: employee?.name || '',
      date,
      currentShift: cellShift?.shift || null,
      currentNote: cellShift?.note,
      hasOverride: cellShift?.source === 'override',
    })
  }

  const handleSaveShift = async (shift: ShiftType, note?: string) => {
    const { employeeId, date } = editModal
    if (!employeeId) return

    const response = await fetch('/api/admin/override', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ employeeId, date, shift, note }),
    })

    const data = await response.json()
    if (!response.ok) {
      throw new Error(data.error || 'Gagal menyimpan override')
    }

    await fetchSchedule()
  }

  const handleRemoveOverride = async () => {
    const { employeeId, date } = editModal
    if (!employeeId) return

    const response = await fetch(
      `/api/admin/override?employeeId=${employeeId}&date=${encodeURIComponent(date)}`,
      { method: 'DELETE' }
    )

    const data = await response.json()
    if (!response.ok) {
      throw new Error(data.error || 'Gagal menghapus override')
    }

    await fetchSchedule()
  }

  // Summary for Today (if current month is shown)
  const todayGroups = useMemo(() => {
    if (!todayStr.startsWith(month) || employees.length === 0) return null
    const groups: Record<'P' | 'S' | 'OFF' | 'CUTI', string[]> = {
      P: [],
      S: [],
      OFF: [],
      CUTI: [],
    }
    for (const emp of employees) {
      const s = getShiftForCell(emp.id, todayStr)?.shift
      if (s && s in groups) {
        groups[s].push(emp.name)
      }
    }
    return groups
  }, [todayStr, month, employees, getShiftForCell])

  // Daily view helpers
  const activeDailyIndex = useMemo(() => {
    const idx = days.findIndex((d) => d.date === selectedDailyDate)
    return idx >= 0 ? idx : 0
  }, [days, selectedDailyDate])

  const activeDailyInfo = days[activeDailyIndex]

  // Calendar view helpers (Monday-first grid)
  const calendarLeadingEmpty = useMemo(() => {
    if (days.length === 0) return 0
    // getDayOfWeekUTC: 0=Sun..6=Sat -> Monday-first offset: (dow + 6) % 7
    return (days[0].dayOfWeek + 6) % 7
  }, [days])

  const selectedCalendarEmployee =
    employees.find((e) => e.id === selectedEmployeeId) || employees[0] || null

  const calendarStats = useMemo(() => {
    if (!selectedCalendarEmployee) return { P: 0, S: 0, OFF: 0, CUTI: 0 }
    const counts = { P: 0, S: 0, OFF: 0, CUTI: 0 }
    for (const d of days) {
      const s = getShiftForCell(selectedCalendarEmployee.id, d.date)?.shift
      if (s && s in counts) {
        counts[s] += 1
      }
    }
    return counts
  }, [selectedCalendarEmployee, days, getShiftForCell])

  if (loading) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-8 sm:p-12 text-center">
        <div className="inline-flex items-center gap-2.5 text-slate-500 text-sm font-medium">
          <div className="w-4 h-4 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
          <span>Memuat jadwal shift...</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-red-200 p-6 sm:p-8 text-center">
        <p className="text-red-600 font-semibold mb-3 text-sm">{error}</p>
        <button
          onClick={fetchSchedule}
          className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-xl hover:bg-indigo-700 transition-colors"
        >
          Coba Lagi
        </button>
      </div>
    )
  }

  if (employees.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-8 text-center text-slate-600 text-sm">
        Belum ada karyawan aktif. Tambahkan karyawan terlebih dahulu lewat menu Admin.
      </div>
    )
  }

  const displayYear = Number(month.slice(0, 4))

  return (
    <div className="space-y-4">
      {/* Today Quick Snapshot */}
      {todayGroups && (
        <section className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-200/80">
                <Sparkles className="w-3.5 h-3.5" />
                Shift Hari Ini
              </span>
              <span className="text-xs sm:text-sm font-medium text-slate-600">
                {formatFullIndoDate(todayStr)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
            {(['P', 'S', 'OFF', 'CUTI'] as const).map((code) => {
              const meta = getShiftMeta(code)
              const Icon = meta.icon
              const names = todayGroups[code]
              return (
                <div
                  key={code}
                  className={`rounded-xl border p-2.5 sm:p-3 ${meta.cellBg} border-slate-200/70`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${meta.badgeClass}`}
                    >
                      <Icon className="w-3 h-3" />
                      {meta.fullLabel}
                    </span>
                    <span className="text-xs font-bold text-slate-600">{names.length}</span>
                  </div>
                  {names.length > 0 ? (
                    <p className="text-xs font-medium text-slate-800 leading-relaxed line-clamp-2">
                      {names.join(', ')}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-400 italic">Tidak ada</p>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* View Switcher Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="inline-grid grid-cols-3 bg-slate-200/70 p-1 rounded-xl w-full sm:w-auto"
          role="tablist"
          aria-label="Mode tampilan jadwal"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'table'}
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              viewMode === 'table'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Table2 className="w-4 h-4" />
            <span>Tabel</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'daily'}
            onClick={() => setViewMode('daily')}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              viewMode === 'daily'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListChecks className="w-4 h-4" />
            <span>Harian</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'calendar'}
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              viewMode === 'calendar'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            <span>Kalender</span>
          </button>
        </div>

        <p className="text-xs text-slate-500 px-0.5">
          {isAdmin
            ? 'Ketuk sel atau kartu untuk mengubah shift / cuti.'
            : 'Sel dengan titik merah memiliki catatan — ketuk untuk membaca.'}
        </p>
      </div>

      {/* VIEW 1: MATRIX TABLE */}
      {viewMode === 'table' && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="overflow-x-auto max-h-[72vh] nice-scrollbar">
            <table className="min-w-full border-collapse">
              <thead className="sticky top-0 z-20 bg-white">
                <tr>
                  <th className="sticky left-0 top-0 z-30 bg-slate-50 px-3 sm:px-4 py-3 text-left text-xs sm:text-sm font-bold text-slate-800 border-r border-b border-slate-200 min-w-[120px] sm:min-w-[155px] shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)]">
                    <div>Karyawan</div>
                    <div className="text-[10px] font-medium text-slate-500">
                      Kuota Cuti {displayYear}
                    </div>
                  </th>

                  {days.map((day) => (
                    <th
                      key={day.date}
                      ref={day.isToday ? todayHeaderRef : null}
                      className={`px-1.5 py-2.5 text-center border-b border-r border-slate-100 min-w-[48px] sm:min-w-[52px] ${
                        day.isToday
                          ? 'bg-indigo-50 border-b-2 border-b-indigo-600'
                          : 'bg-slate-50/90'
                      }`}
                    >
                      <div className="flex flex-col items-center gap-0.5">
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-wide ${
                            day.isToday
                              ? 'text-indigo-700'
                              : day.isSunday
                                ? 'text-rose-500'
                                : 'text-slate-500'
                          }`}
                        >
                          {day.dayName}
                        </span>
                        <span
                          className={`w-7 h-7 flex items-center justify-center rounded-full text-sm font-bold ${
                            day.isToday
                              ? 'bg-indigo-600 text-white shadow-sm'
                              : day.isSunday
                                ? 'text-rose-600'
                                : 'text-slate-800'
                          }`}
                        >
                          {day.dayNumber}
                        </span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {employees.map((employee) => {
                  const leaveInfo = leaveSummaryMap[employee.id]
                  const usedLeave = leaveInfo?.used ?? 0

                  return (
                    <tr key={employee.id} className="group hover:bg-slate-50/60">
                      <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 px-3 sm:px-4 py-2.5 border-r border-slate-200 whitespace-nowrap shadow-[2px_0_6px_-2px_rgba(15,23,42,0.06)]">
                        <div className="font-semibold text-xs sm:text-sm text-slate-900 truncate max-w-[105px] sm:max-w-[140px]">
                          {employee.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1">
                          <span
                            className={`inline-block text-[10px] font-semibold px-1.5 py-0.2 rounded ${
                              usedLeave >= maxLeavePerYear
                                ? 'bg-red-50 text-red-700'
                                : usedLeave > 0
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            Cuti {usedLeave}/{maxLeavePerYear}
                          </span>
                        </div>
                      </td>

                      {days.map((day) => {
                        const cellShift = getShiftForCell(employee.id, day.date)
                        const hasNote = Boolean(cellShift?.note)
                        const hasOverride = cellShift?.source === 'override'
                        const meta = getShiftMeta(cellShift?.shift)

                        return (
                          <td
                            key={`${employee.id}-${day.date}`}
                            onClick={() => handleCellClick(employee.id, day.date)}
                            className={`p-1 text-center border-r border-b border-slate-100 relative min-w-[48px] sm:min-w-[52px] transition-colors ${
                              isAdmin || hasNote ? 'cursor-pointer' : 'cursor-default'
                            } ${meta.cellBg} ${
                              day.isToday ? 'ring-1 ring-inset ring-indigo-300/80' : ''
                            }`}
                            title={
                              hasNote
                                ? `Catatan: ${cellShift?.note}`
                                : isAdmin
                                  ? 'Klik untuk edit'
                                  : ''
                            }
                          >
                            <div className="flex flex-col items-center justify-center h-10 sm:h-11">
                              <span
                                className={`inline-flex items-center justify-center rounded-lg border px-1.5 py-0.5 font-bold tracking-tight ${
                                  cellShift?.shift === 'CUTI'
                                    ? 'text-[10px] sm:text-[11px]'
                                    : 'text-xs sm:text-[13px]'
                                } ${meta.badgeClass}`}
                              >
                                {meta.label}
                              </span>

                              {hasNote && (
                                <span
                                  className="absolute top-1 right-1 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white"
                                  aria-label="Ada catatan"
                                />
                              )}
                              {isAdmin && hasOverride && (
                                <span
                                  className="absolute bottom-1 right-1 w-2 h-2 bg-indigo-600 rounded-full ring-2 ring-white"
                                  aria-label="Override manual"
                                />
                              )}
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: DAILY MOBILE-FRIENDLY CARDS */}
      {viewMode === 'daily' && activeDailyInfo && (
        <div className="space-y-3">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-3 sm:p-4 space-y-3">
            {/* Day Header Controls */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const prev = days[Math.max(0, activeDailyIndex - 1)]
                  if (prev) setSelectedDailyDate(prev.date)
                }}
                disabled={activeDailyIndex === 0}
                className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-700"
                aria-label="Hari sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="text-center">
                <div className="flex items-center justify-center gap-2">
                  <span className="text-sm sm:text-base font-bold text-slate-900">
                    {formatFullIndoDate(activeDailyInfo.date)}
                  </span>
                  {activeDailyInfo.isToday && (
                    <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-full bg-indigo-600 text-white">
                      Hari Ini
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const next = days[Math.min(days.length - 1, activeDailyIndex + 1)]
                  if (next) setSelectedDailyDate(next.date)
                }}
                disabled={activeDailyIndex === days.length - 1}
                className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-700"
                aria-label="Hari berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Date Strip */}
            <div ref={dailyStripRef} className="relative flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {days.map((d) => {
                const selected = d.date === activeDailyInfo.date
                return (
                  <button
                    key={d.date}
                    ref={selected ? dailyChipActiveRef : null}
                    type="button"
                    onClick={() => setSelectedDailyDate(d.date)}
                    className={`shrink-0 w-11 py-1.5 rounded-xl border text-center transition-all ${
                      selected
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : d.isToday
                          ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div
                      className={`text-[10px] font-semibold ${
                        selected
                          ? 'text-indigo-100'
                          : d.isSunday
                            ? 'text-rose-500'
                            : 'text-slate-500'
                      }`}
                    >
                      {d.dayName}
                    </div>
                    <div className="text-sm font-bold">{d.dayNumber}</div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Employee Cards for Selected Day */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            {employees.map((employee) => {
              const cellShift = getShiftForCell(employee.id, activeDailyInfo.date)
              const meta = getShiftMeta(cellShift?.shift)
              const Icon = meta.icon
              const hasNote = Boolean(cellShift?.note)
              const hasOverride = cellShift?.source === 'override'
              const leaveInfo = leaveSummaryMap[employee.id]
              const usedLeave = leaveInfo?.used ?? 0

              return (
                <button
                  key={employee.id}
                  type="button"
                  onClick={() => handleCellClick(employee.id, activeDailyInfo.date)}
                  disabled={!isAdmin && !hasNote}
                  className={`text-left bg-white rounded-2xl border p-3.5 sm:p-4 transition-all flex flex-col justify-between gap-2.5 ${
                    isAdmin || hasNote
                      ? 'hover:border-indigo-300 hover:shadow-md active:scale-[0.99] cursor-pointer'
                      : 'cursor-default'
                  } border-slate-200/90 shadow-sm`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 font-bold text-sm flex items-center justify-center shrink-0">
                        {employee.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 truncate">
                          {employee.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Cuti {displayYear}: {usedLeave}/{maxLeavePerYear}
                          {isAdmin && hasOverride && (
                            <span className="ml-1.5 text-indigo-600 font-semibold">· Override</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold border shrink-0 ${meta.badgeClass}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{meta.fullLabel}</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                    <span>Jam: {meta.hours}</span>
                    {hasNote ? (
                      <span className="inline-flex items-center gap-1 text-rose-600 font-medium truncate max-w-[180px]">
                        <MessageSquareText className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{cellShift?.note}</span>
                      </span>
                    ) : isAdmin ? (
                      <span className="text-indigo-600 font-medium">Ketuk untuk ubah</span>
                    ) : null}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* VIEW 3: MONTHLY CALENDAR PER EMPLOYEE */}
      {viewMode === 'calendar' && selectedCalendarEmployee && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-3.5 sm:p-5 space-y-4">
          {/* Employee Chips Selector */}
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {employees.map((emp) => {
              const active = emp.id === selectedCalendarEmployee.id
              return (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => setSelectedEmployeeId(emp.id)}
                  className={`shrink-0 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {emp.name}
                </button>
              )
            })}
          </div>

          {/* Monthly Stats + Annual Leave Quota Bar */}
          {(() => {
            const leaveInfo = leaveSummaryMap[selectedCalendarEmployee.id]
            const used = leaveInfo?.used ?? 0
            const remaining = leaveInfo?.remaining ?? maxLeavePerYear
            const pct = Math.min(100, Math.round((used / maxLeavePerYear) * 100))

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold">
                    Pagi: {calendarStats.P}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900 text-xs font-bold">
                    Siang: {calendarStats.S}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900 text-xs font-bold">
                    Off: {calendarStats.OFF}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 text-xs font-bold">
                    Cuti bln ini: {calendarStats.CUTI}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      Kuota Cuti {displayYear}
                    </span>
                    <span className="font-bold text-emerald-700">
                      Terpakai {used}/{maxLeavePerYear} · Sisa {remaining}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        remaining === 0
                          ? 'bg-red-500'
                          : remaining <= 3
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            )
          })()}

          {/* 7-column Calendar Grid (Monday first) */}
          <div>
            <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-1.5">
              {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((dName, idx) => (
                <div
                  key={dName}
                  className={`text-center text-[11px] font-bold py-1 ${
                    idx === 6 ? 'text-rose-500' : 'text-slate-500'
                  }`}
                >
                  {dName}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {Array.from({ length: calendarLeadingEmpty }).map((_, idx) => (
                <div key={`empty-${idx}`} className="h-16 sm:h-20 rounded-xl bg-slate-50/60" />
              ))}

              {days.map((day) => {
                const cellShift = getShiftForCell(selectedCalendarEmployee.id, day.date)
                const meta = getShiftMeta(cellShift?.shift)
                const hasNote = Boolean(cellShift?.note)
                const hasOverride = cellShift?.source === 'override'

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => handleCellClick(selectedCalendarEmployee.id, day.date)}
                    disabled={!isAdmin && !hasNote}
                    className={`relative h-16 sm:h-20 p-1.5 sm:p-2 rounded-xl border flex flex-col items-center justify-between transition-all ${
                      meta.cellBg
                    } ${
                      day.isToday
                        ? 'border-indigo-500 ring-2 ring-indigo-200'
                        : 'border-slate-200/80'
                    } ${isAdmin || hasNote ? 'cursor-pointer hover:shadow-sm' : 'cursor-default'}`}
                  >
                    <span
                      className={`text-[11px] sm:text-xs font-bold self-start leading-none ${
                        day.isToday
                          ? 'text-indigo-700'
                          : day.isSunday
                            ? 'text-rose-600'
                            : 'text-slate-700'
                      }`}
                    >
                      {day.dayNumber}
                    </span>

                    <span
                      className={`px-1.5 py-0.5 rounded-md border font-bold ${
                        cellShift?.shift === 'CUTI'
                          ? 'text-[9px] sm:text-[11px]'
                          : 'text-[11px] sm:text-xs'
                      } ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>

                    {hasNote && (
                      <span
                        className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full"
                        aria-label="Ada catatan"
                      />
                    )}
                    {isAdmin && hasOverride && (
                      <span
                        className="absolute bottom-1.5 right-1.5 w-1.5 h-1.5 bg-indigo-600 rounded-full"
                        aria-label="Override manual"
                      />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Edit Shift Modal (Admin) */}
      <EditShiftModal
        isOpen={editModal.isOpen}
        onClose={() => setEditModal((prev) => ({ ...prev, isOpen: false }))}
        employeeName={editModal.employeeName}
        date={editModal.date}
        currentShift={editModal.currentShift}
        currentNote={editModal.currentNote}
        hasOverride={editModal.hasOverride}
        leaveSummary={
          editModal.employeeId ? leaveSummaryMap[editModal.employeeId] : undefined
        }
        onSave={handleSaveShift}
        onRemoveOverride={handleRemoveOverride}
      />

      {/* Note Viewer Modal (Public / Viewer) */}
      {noteModal.isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 sm:p-4"
          onClick={() => setNoteModal((prev) => ({ ...prev, isOpen: false }))}
        >
          <div
            className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-sm w-full p-5 border border-slate-200/80"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start mb-3">
              <div>
                <h3 className="font-bold text-slate-900">{noteModal.employeeName}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {formatFullIndoDate(noteModal.date)} · Shift:{' '}
                  <strong className="text-slate-700">{noteModal.shift || '-'}</strong>
                </p>
              </div>
              <button
                onClick={() => setNoteModal((prev) => ({ ...prev, isOpen: false }))}
                className="p-1.5 hover:bg-slate-100 rounded-xl text-slate-500"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-sm text-slate-800 leading-relaxed">
              {noteModal.note}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
