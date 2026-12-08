'use client'

import { useState, useEffect, useCallback } from 'react'
import { X, CalendarCheck2, Plus, Trash2, ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react'
import { getJakartaToday, isValidDateYMD, MAX_ANNUAL_LEAVE } from '@/lib/utils/shift-calculator'

interface EmployeeLeaveSummary {
  id: number
  name: string
  year: number
  used: number
  remaining: number
  max: number
  dates: { date: string; note?: string }[]
}

interface ManageLeaveModalProps {
  isOpen: boolean
  initialYear: number
  onClose: () => void
  onLeaveChanged: () => void
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

function formatIndoShort(dateStr: string): string {
  if (!isValidDateYMD(dateStr)) return dateStr
  const [y, m, d] = dateStr.split('-').map(Number)
  return `${d} ${MONTH_SHORT[m - 1]} ${y}`
}

export default function ManageLeaveModal({
  isOpen,
  initialYear,
  onClose,
  onLeaveChanged,
}: ManageLeaveModalProps) {
  const todayStr = getJakartaToday()
  const [year, setYear] = useState<number>(initialYear)
  const [employees, setEmployees] = useState<EmployeeLeaveSummary[]>([])
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(null)
  const [selectedDates, setSelectedDates] = useState<string[]>([todayStr])
  const [note, setNote] = useState<string>('Cuti disetujui admin')

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [removingKey, setRemovingKey] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const fetchLeaveSummary = useCallback(async (targetYear: number) => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/admin/leave?year=${targetYear}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memuat data cuti')
      }
      const list: EmployeeLeaveSummary[] = data.employees || []
      setEmployees(list)
      setSelectedEmployeeId((prev) => {
        if (prev && list.some((e) => e.id === prev)) return prev
        return list[0]?.id ?? null
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data cuti')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isOpen) {
      setYear(initialYear)
      setError('')
      setSuccessMsg('')
      setSelectedDates([todayStr.startsWith(`${initialYear}-`) ? todayStr : `${initialYear}-01-01`])
      setNote('Cuti disetujui admin')
      fetchLeaveSummary(initialYear)
    }
  }, [isOpen, initialYear, todayStr, fetchLeaveSummary])

  if (!isOpen) return null

  const selectedEmployee = employees.find((e) => e.id === selectedEmployeeId) || null

  const handleYearChange = (nextYear: number) => {
    setYear(nextYear)
    setSuccessMsg('')
    setError('')
    fetchLeaveSummary(nextYear)
  }

  const handleDateChange = (idx: number, val: string) => {
    setSelectedDates((prev) => {
      const next = [...prev]
      next[idx] = val
      return next
    })
  }

  const handleAddDateRow = () => {
    if (selectedDates.length >= MAX_ANNUAL_LEAVE) return
    const fallback = selectedDates[selectedDates.length - 1] || `${year}-01-01`
    setSelectedDates((prev) => [...prev, fallback])
  }

  const handleRemoveDateRow = (idx: number) => {
    if (selectedDates.length <= 1) return
    setSelectedDates((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleApproveLeave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedEmployeeId) return

    const cleanDates = Array.from(new Set(selectedDates.filter(Boolean)))
    if (cleanDates.length === 0) {
      setError('Pilih minimal 1 tanggal cuti.')
      return
    }

    setSaving(true)
    setError('')
    setSuccessMsg('')

    try {
      const res = await fetch('/api/admin/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeId: selectedEmployeeId,
          dates: cleanDates,
          note: note.trim() || 'Cuti disetujui admin',
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyetujui cuti')
      }

      setSuccessMsg(
        `Cuti untuk ${selectedEmployee?.name || 'karyawan'} (${cleanDates.length} hari) berhasil disetujui & masuk ke jadwal.`
      )
      await fetchLeaveSummary(year)
      onLeaveChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyetujui cuti')
    } finally {
      setSaving(false)
    }
  }

  const handleCancelLeave = async (employeeId: number, employeeName: string, date: string) => {
    if (!confirm(`Batalkan cuti ${employeeName} pada ${formatIndoShort(date)}? Shift akan dikembalikan ke pola.`)) {
      return
    }

    const key = `${employeeId}-${date}`
    setRemovingKey(key)
    setError('')
    setSuccessMsg('')

    try {
      const res = await fetch(
        `/api/admin/override?employeeId=${employeeId}&date=${encodeURIComponent(date)}`,
        { method: 'DELETE' }
      )
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Gagal membatalkan cuti')
      }
      setSuccessMsg(`Cuti ${employeeName} pada ${formatIndoShort(date)} dibatalkan.`)
      await fetchLeaveSummary(year)
      onLeaveChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membatalkan cuti')
    } finally {
      setRemovingKey(null)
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
        {/* Header */}
        <div className="flex justify-between items-center p-4 sm:p-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Kelola &amp; Approval Cuti</h2>
              <p className="text-xs text-slate-500">
                Maksimal {MAX_ANNUAL_LEAVE} kali cuti per karyawan dalam 1 tahun kalender.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-xl text-slate-500 transition-colors"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6">
          {/* Year Switcher */}
          <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              Periode Tahun
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleYearChange(year - 1)}
                className="p-1.5 rounded-lg hover:bg-white border border-transparent hover:border-slate-200 text-slate-600"
                aria-label="Tahun sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 py-1 text-sm font-bold text-slate-900 bg-white rounded-lg border border-slate-200">
                {year}
              </span>
              <button
                type="button"
                onClick={() => handleYearChange(year + 1)}
                className="p-1.5 rounded-lg hover:bg-white border border-transparent hover:border-slate-200 text-slate-600"
                aria-label="Tahun berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Form Approve / Assign Cuti */}
          {employees.length > 0 && (
            <form
              onSubmit={handleApproveLeave}
              className="border border-emerald-200/80 rounded-2xl p-4 bg-emerald-50/40 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-slate-900 text-sm">
                  Approve Permintaan &amp; Buat Cuti di Shift
                </h3>
                {selectedEmployee && (
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                      selectedEmployee.remaining === 0
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : selectedEmployee.remaining <= 3
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                    }`}
                  >
                    Sisa Kuota {selectedEmployee.year}: {selectedEmployee.remaining}/{selectedEmployee.max} hari
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="leave-employee" className="block text-xs font-semibold text-slate-700 mb-1">
                    Karyawan
                  </label>
                  <select
                    id="leave-employee"
                    value={selectedEmployeeId ?? ''}
                    onChange={(e) => setSelectedEmployeeId(Number(e.target.value))}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    disabled={saving}
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} (Sisa {emp.remaining}/{emp.max})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="leave-note" className="block text-xs font-semibold text-slate-700 mb-1">
                    Catatan Persetujuan
                  </label>
                  <input
                    id="leave-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Cuti disetujui admin"
                    maxLength={100}
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    disabled={saving}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Tanggal Cuti yang Disetujui
                  </label>
                  <button
                    type="button"
                    onClick={handleAddDateRow}
                    disabled={saving || selectedDates.length >= MAX_ANNUAL_LEAVE}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah tanggal</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedDates.map((dateVal, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="date"
                        value={dateVal}
                        onChange={(e) => handleDateChange(idx, e.target.value)}
                        className="flex-1 px-3 py-2 border border-slate-300 rounded-xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        required
                        disabled={saving}
                      />
                      {selectedDates.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDateRow(idx)}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl"
                          aria-label="Hapus tanggal"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving || !selectedEmployee || selectedEmployee.remaining === 0}
                  className="w-full sm:w-auto px-5 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-xl hover:bg-emerald-700 disabled:opacity-50 shadow-sm transition-colors"
                >
                  {saving ? 'Menyimpan...' : 'Approve & Pasang Cuti'}
                </button>
              </div>
            </form>
          )}

          {/* Rekap Cuti Semua Karyawan */}
          <div>
            <h3 className="font-bold text-slate-900 text-sm mb-3">
              Rekap Kuota Cuti Karyawan ({year})
            </h3>

            {loading ? (
              <div className="text-sm text-slate-500 text-center py-6">Memuat rekap cuti...</div>
            ) : employees.length === 0 ? (
              <div className="text-sm text-slate-500 text-center py-6">Belum ada karyawan aktif.</div>
            ) : (
              <div className="space-y-3">
                {employees.map((emp) => {
                  const pct = Math.min(100, Math.round((emp.used / emp.max) * 100))
                  const barColor =
                    emp.remaining === 0
                      ? 'bg-red-500'
                      : emp.remaining <= 3
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'

                  return (
                    <div
                      key={emp.id}
                      className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-slate-900">{emp.name}</span>
                        <span className="text-xs font-semibold text-slate-600">
                          Terpakai <strong className="text-slate-900">{emp.used}</strong> / {emp.max}
                          <span className="text-slate-400 mx-1.5">·</span>
                          <span
                            className={
                              emp.remaining === 0
                                ? 'text-red-600'
                                : emp.remaining <= 3
                                  ? 'text-amber-600'
                                  : 'text-emerald-700'
                            }
                          >
                            Sisa {emp.remaining}
                          </span>
                        </span>
                      </div>

                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      {emp.dates.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {emp.dates.map((item) => {
                            const key = `${emp.id}-${item.date}`
                            return (
                              <span
                                key={item.date}
                                title={item.note || 'Cuti'}
                                className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium"
                              >
                                <span>{formatIndoShort(item.date)}</span>
                                <button
                                  type="button"
                                  onClick={() => handleCancelLeave(emp.id, emp.name, item.date)}
                                  disabled={removingKey === key}
                                  className="p-0.5 rounded hover:bg-emerald-200/70 text-emerald-700 hover:text-red-700 disabled:opacity-40"
                                  title="Batalkan cuti ini"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </span>
                            )
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400">Belum ada cuti di tahun {year}.</p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 flex justify-end bg-slate-50/70 rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  )
}
