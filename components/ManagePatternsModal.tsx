'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { X, Trash2 } from 'lucide-react'
import {
  ShiftType,
  Pattern,
  addDaysYMD,
  getDayOfWeekUTC,
  getJakartaToday,
  isValidDateYMD,
  resolveShift,
} from '@/lib/utils/shift-calculator'

interface EmployeeItem {
  id: number
  name: string
  sortOrder: number
  active: boolean
}

interface PatternVersion {
  id: number
  employeeId: number
  effectiveFrom: string
  cycleStartDate: string
  pattern: ShiftType[]
  createdAt: string
}

interface ManagePatternsModalProps {
  isOpen: boolean
  onClose: () => void
  onPatternChanged: () => void
}

const DEFAULT_PATTERN: ShiftType[] = ['S', 'P', 'P', 'P', 'P', 'OFF']
const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

function getShiftBadgeClass(shift: ShiftType | null): string {
  switch (shift) {
    case 'P':
      return 'bg-amber-100 text-amber-900 border-amber-300'
    case 'S':
      return 'bg-sky-100 text-sky-900 border-sky-300'
    case 'OFF':
      return 'bg-rose-100 text-rose-900 border-rose-300'
    case 'CUTI':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300'
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200'
  }
}

function formatShortDate(dateStr: string): string {
  if (!isValidDateYMD(dateStr)) return dateStr
  const [, month, day] = dateStr.split('-')
  return `${day}/${month}`
}

function formatIndoDate(dateStr: string): string {
  if (!isValidDateYMD(dateStr)) return dateStr
  const [year, month, day] = dateStr.split('-')
  return `${day}/${month}/${year}`
}

export default function ManagePatternsModal({
  isOpen,
  onClose,
  onPatternChanged,
}: ManagePatternsModalProps) {
  const todayStr = getJakartaToday()

  const [employees, setEmployees] = useState<EmployeeItem[]>([])
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(null)
  const [history, setHistory] = useState<PatternVersion[]>([])

  const [loadingEmployees, setLoadingEmployees] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const [patternDays, setPatternDays] = useState<ShiftType[]>([...DEFAULT_PATTERN])
  const [cycleStartDate, setCycleStartDate] = useState<string>(todayStr)
  const [effectiveFrom, setEffectiveFrom] = useState<string>(todayStr)
  const [effectiveEditedManually, setEffectiveEditedManually] = useState(false)

  const fetchEmployees = useCallback(async () => {
    setLoadingEmployees(true)
    setError('')
    try {
      const res = await fetch('/api/admin/employees', { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memuat daftar karyawan')
      }
      const activeList: EmployeeItem[] = (data.employees || []).filter(
        (e: EmployeeItem) => e.active
      )
      setEmployees(activeList)
      setSelectedEmployeeId(prev => {
        if (prev && activeList.some(e => e.id === prev)) return prev
        return activeList[0]?.id ?? null
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar karyawan')
    } finally {
      setLoadingEmployees(false)
    }
  }, [])

  const fetchHistory = useCallback(async (employeeId: number) => {
    setLoadingHistory(true)
    setError('')
    try {
      const res = await fetch(
        `/api/admin/patterns?employee_id=${employeeId}`,
        { cache: 'no-store' }
      )
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memuat riwayat pola')
      }
      const versions: PatternVersion[] = data.patterns || []
      setHistory(versions)

      if (versions.length > 0 && versions[0].pattern.length === 6) {
        setPatternDays([...versions[0].pattern])
      } else {
        setPatternDays([...DEFAULT_PATTERN])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat riwayat pola')
    } finally {
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    if (isOpen) {
      setSuccessMsg('')
      setError('')
      setEffectiveEditedManually(false)
      setCycleStartDate(todayStr)
      setEffectiveFrom(todayStr)
      fetchEmployees()
    }
  }, [isOpen, todayStr, fetchEmployees])

  useEffect(() => {
    if (isOpen && selectedEmployeeId) {
      setSuccessMsg('')
      fetchHistory(selectedEmployeeId)
    }
  }, [isOpen, selectedEmployeeId, fetchHistory])

  // Determine which existing pattern version is active today
  const activeTodayVersionId = useMemo(() => {
    let best: PatternVersion | null = null
    for (const v of history) {
      if (v.effectiveFrom <= todayStr) {
        if (!best || v.effectiveFrom > best.effectiveFrom) {
          best = v
        }
      }
    }
    return best?.id ?? null
  }, [history, todayStr])

  // Live 12-day preview starting from effectiveFrom
  const previewDays = useMemo(() => {
    if (!isValidDateYMD(effectiveFrom) || !isValidDateYMD(cycleStartDate)) {
      return []
    }

    const draftPattern: Pattern = {
      effectiveFrom,
      cycleStartDate,
      pattern: patternDays,
    }

    const items = []
    for (let i = 0; i < 12; i++) {
      const date = addDaysYMD(effectiveFrom, i)
      const dayOfWeek = getDayOfWeekUTC(date)
      const resolved = resolveShift(date, [draftPattern], [])
      items.push({
        date,
        dayName: DAY_NAMES[dayOfWeek],
        isSunday: dayOfWeek === 0,
        shift: resolved.shift,
      })
    }
    return items
  }, [effectiveFrom, cycleStartDate, patternDays])

  if (!isOpen) return null

  const handleCycleStartChange = (nextDate: string) => {
    setCycleStartDate(nextDate)
    if (!effectiveEditedManually) {
      setEffectiveFrom(nextDate)
    }
  }

  const handleEffectiveFromChange = (nextDate: string) => {
    setEffectiveFrom(nextDate)
    setEffectiveEditedManually(true)
  }

  const handleDayShiftChange = (index: number, shift: ShiftType) => {
    setPatternDays(prev => {
      const next = [...prev]
      next[index] = shift
      return next
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedEmployeeId) return

    setSaving(true)
    setError('')
    setSuccessMsg('')

    try {
      const res = await fetch('/api/admin/patterns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeId: selectedEmployeeId,
          effectiveFrom,
          cycleStartDate,
          pattern: patternDays,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan pola baru')
      }

      const selectedEmp = employees.find(emp => emp.id === selectedEmployeeId)
      setSuccessMsg(`Pola baru untuk ${selectedEmp?.name || 'karyawan'} berhasil disimpan.`)
      await fetchHistory(selectedEmployeeId)
      onPatternChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pola baru')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteVersion = async (versionId: number) => {
    if (!selectedEmployeeId) return
    if (!confirm('Hapus versi pola ini? Jadwal yang memakai versi ini akan kembali ke versi sebelumnya atau kosong.')) {
      return
    }

    setError('')
    setSuccessMsg('')
    try {
      const res = await fetch(`/api/admin/patterns?id=${versionId}`, {
        method: 'DELETE',
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus versi pola')
      }

      setSuccessMsg('Versi pola berhasil dihapus.')
      await fetchHistory(selectedEmployeeId)
      onPatternChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus versi pola')
    }
  }

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] flex flex-col border border-slate-200/80"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex justify-between items-center p-4 sm:p-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Atur Pola Shift</h2>
            <p className="text-xs text-slate-500">
              Siklus 6 hari berulang per karyawan. Versi baru tidak mengubah jadwal sebelum tanggal berlaku.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-xl text-slate-500"
            disabled={saving}
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 md:p-6 overflow-y-auto space-y-6">
          {/* Employee Selector */}
          <div>
            <label htmlFor="pattern-employee" className="block text-sm font-medium text-gray-700 mb-1.5">
              Pilih Karyawan
            </label>
            {loadingEmployees ? (
              <div className="text-sm text-gray-500">Memuat karyawan...</div>
            ) : employees.length === 0 ? (
              <div className="text-sm text-red-600">Tidak ada karyawan aktif.</div>
            ) : (
              <select
                id="pattern-employee"
                value={selectedEmployeeId ?? ''}
                onChange={(e) => setSelectedEmployeeId(Number(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                disabled={saving}
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {error && (
            <div className="p-3 bg-red-100 text-red-800 rounded text-sm">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-green-100 text-green-800 rounded text-sm">
              {successMsg}
            </div>
          )}

          {/* New Pattern Form */}
          {selectedEmployeeId && (
            <form onSubmit={handleSubmit} className="space-y-5 border rounded-lg p-4 bg-gray-50">
              <h3 className="font-semibold text-gray-900 text-sm">Buat Versi Pola Baru</h3>

              {/* 6-day cycle selector */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Urutan Pola 6 Hari (Hari 1 s/d Hari 6)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                  {patternDays.map((shift, idx) => (
                    <div
                      key={idx}
                      className="bg-white border border-gray-200 rounded-md p-2 flex flex-col items-center gap-1.5"
                    >
                      <span className="text-xs font-medium text-gray-500">Hari {idx + 1}</span>
                      <div className="grid grid-cols-3 gap-1 w-full">
                        {(['P', 'S', 'OFF'] as ShiftType[]).map((opt) => {
                          const active = shift === opt
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handleDayShiftChange(idx, opt)}
                              disabled={saving}
                              className={`py-1.5 text-xs font-semibold rounded border transition-colors ${
                                active
                                  ? getShiftBadgeClass(opt) + ' ring-1 ring-offset-1 ring-gray-400'
                                  : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-100'
                              }`}
                            >
                              {opt === 'OFF' ? 'OFF' : opt}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cycle-start-date" className="block text-sm font-medium text-gray-700 mb-1">
                    Tanggal Mulai Siklus (Hari ke-1)
                  </label>
                  <input
                    id="cycle-start-date"
                    type="date"
                    value={cycleStartDate}
                    onChange={(e) => handleCycleStartChange(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    disabled={saving}
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Menentukan tanggal jatuhnya Hari 1 pada pola.
                  </p>
                </div>

                <div>
                  <label htmlFor="effective-from-date" className="block text-sm font-medium text-gray-700 mb-1">
                    Berlaku Mulai Tanggal
                  </label>
                  <input
                    id="effective-from-date"
                    type="date"
                    value={effectiveFrom}
                    onChange={(e) => handleEffectiveFromChange(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    disabled={saving}
                    required
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Jadwal sebelum tanggal ini tetap memakai pola lama.
                  </p>
                </div>
              </div>

              {/* 12-day live preview */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-700">
                    Pratinjau 12 Hari ke Depan
                  </span>
                  <span className="text-xs text-gray-500">
                    Mulai {formatIndoDate(effectiveFrom)}
                  </span>
                </div>
                {previewDays.length === 0 ? (
                  <p className="text-xs text-gray-500">Pilih tanggal yang valid untuk melihat pratinjau.</p>
                ) : (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                    {previewDays.map((item) => (
                      <div
                        key={item.date}
                        className={`p-2 rounded border text-center ${getShiftBadgeClass(item.shift)}`}
                      >
                        <div className={`text-[11px] ${item.isSunday ? 'text-red-600 font-semibold' : 'text-gray-600'}`}>
                          {item.dayName}, {formatShortDate(item.date)}
                        </div>
                        <div className="font-bold text-sm mt-0.5">
                          {item.shift || '-'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Pola Baru'}
                </button>
              </div>
            </form>
          )}

          {/* Pattern History */}
          {selectedEmployeeId && (
            <div>
              <h3 className="font-semibold text-gray-900 text-sm mb-2">
                Riwayat Versi Pola
              </h3>
              {loadingHistory ? (
                <div className="text-sm text-gray-500">Memuat riwayat pola...</div>
              ) : history.length === 0 ? (
                <div className="text-sm text-gray-500 p-3 bg-gray-50 rounded border">
                  Belum ada pola untuk karyawan ini. Silakan isi form di atas.
                </div>
              ) : (
                <div className="space-y-2">
                  {history.map((version) => {
                    const isActiveToday = version.id === activeTodayVersionId
                    const isFuture = version.effectiveFrom > todayStr

                    return (
                      <div
                        key={version.id}
                        className={`p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isActiveToday ? 'border-blue-300 bg-blue-50/40' : 'border-gray-200 bg-white'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-gray-800">
                              Berlaku: {formatIndoDate(version.effectiveFrom)}
                            </span>
                            <span className="text-gray-500">
                              · Siklus Hari 1: {formatIndoDate(version.cycleStartDate)}
                            </span>
                            {isActiveToday && (
                              <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-800 font-medium">
                                Berlaku Sekarang
                              </span>
                            )}
                            {isFuture && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">
                                Akan Datang
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {version.pattern.map((s, idx) => (
                              <span
                                key={idx}
                                className={`px-2 py-0.5 text-xs font-semibold rounded border ${getShiftBadgeClass(s)}`}
                              >
                                {idx + 1}:{s}
                              </span>
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteVersion(version.id)}
                          className="self-start sm:self-center p-1.5 text-red-600 hover:bg-red-50 rounded"
                          title="Hapus versi pola ini"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  )
}
