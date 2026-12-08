'use client'

import { useState, useEffect } from 'react'
import { X, Sun, Sunset, Coffee, CalendarCheck2, RotateCcw, AlertCircle } from 'lucide-react'
import { LeaveUsageSummary, MAX_ANNUAL_LEAVE, ShiftType } from '@/lib/utils/shift-calculator'

interface EditShiftModalProps {
  isOpen: boolean
  onClose: () => void
  employeeName: string
  date: string
  currentShift: ShiftType | null
  currentNote?: string
  hasOverride: boolean
  leaveSummary?: LeaveUsageSummary
  onSave: (shift: ShiftType, note?: string) => Promise<void>
  onRemoveOverride: () => Promise<void>
}

export default function EditShiftModal({
  isOpen,
  onClose,
  employeeName,
  date,
  currentShift,
  currentNote,
  hasOverride,
  leaveSummary,
  onSave,
  onRemoveOverride,
}: EditShiftModalProps) {
  const [shift, setShift] = useState<ShiftType>(currentShift || 'P')
  const [note, setNote] = useState(currentNote || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isOpen) {
      setShift(currentShift || 'P')
      setNote(currentNote || '')
      setError('')
    }
  }, [isOpen, currentShift, currentNote, date, employeeName])

  if (!isOpen) return null

  const year = date.slice(0, 4)
  const usedLeave = leaveSummary?.used ?? 0
  const maxLeave = leaveSummary?.max ?? MAX_ANNUAL_LEAVE
  const remainingLeave = leaveSummary?.remaining ?? MAX_ANNUAL_LEAVE
  const isAlreadyCutiToday = currentShift === 'CUTI' && hasOverride
  const isCutiQuotaFull = usedLeave >= maxLeave && !isAlreadyCutiToday

  const formatDate = (dateStr: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr
    const [y, m, d] = dateStr.split('-').map(Number)
    const utcDate = new Date(Date.UTC(y, m - 1, d))
    const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
    const monthNames = [
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
    ]
    return `${dayNames[utcDate.getUTCDay()]}, ${d} ${monthNames[m - 1]} ${y}`
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (shift === 'CUTI' && isCutiQuotaFull) {
      setError(`Kuota cuti tahun ${year} sudah habis (${maxLeave}/${maxLeave} hari).`)
      return
    }

    setLoading(true)
    setError('')

    try {
      const trimmed = note.trim()
      const finalNote =
        trimmed || (shift === 'CUTI' && !isAlreadyCutiToday ? 'Cuti disetujui admin' : undefined)
      await onSave(shift, finalNote)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleRemoveOverride = async () => {
    if (!confirm('Kembalikan shift tanggal ini ke pola asli?')) return

    setLoading(true)
    setError('')
    try {
      await onRemoveOverride()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus override')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-md w-full max-h-[92vh] overflow-y-auto border border-slate-200/80"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-start p-4 sm:p-5 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">Edit Shift</h2>
              {hasOverride && (
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Override
                </span>
              )}
            </div>
            <p className="text-sm font-medium text-slate-700 mt-0.5">{employeeName}</p>
            <p className="text-xs text-slate-500">{formatDate(date)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-xl text-slate-500 transition-colors"
            disabled={loading}
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <label className="block text-sm font-semibold text-slate-800">
                Pilih Shift
              </label>
              <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                Sisa Cuti {year}: {remainingLeave}/{maxLeave}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShift('P')}
                className={`p-3.5 rounded-xl border-2 flex items-center gap-3 text-left transition-all ${
                  shift === 'P'
                    ? 'border-amber-500 bg-amber-50/90 shadow-sm ring-2 ring-amber-200/60'
                    : 'border-slate-200 hover:border-amber-300 bg-white'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Sun className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-sm">P · Pagi</div>
                  <div className="text-xs text-slate-500">07.00 - 15.00</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setShift('S')}
                className={`p-3.5 rounded-xl border-2 flex items-center gap-3 text-left transition-all ${
                  shift === 'S'
                    ? 'border-sky-500 bg-sky-50/90 shadow-sm ring-2 ring-sky-200/60'
                    : 'border-slate-200 hover:border-sky-300 bg-white'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                  <Sunset className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-sm">S · Siang</div>
                  <div className="text-xs text-slate-500">14.00 - 22.00</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setShift('OFF')}
                className={`p-3.5 rounded-xl border-2 flex items-center gap-3 text-left transition-all ${
                  shift === 'OFF'
                    ? 'border-rose-500 bg-rose-50/90 shadow-sm ring-2 ring-rose-200/60'
                    : 'border-slate-200 hover:border-rose-300 bg-white'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <Coffee className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-sm">OFF</div>
                  <div className="text-xs text-slate-500">Libur / Izin</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => !isCutiQuotaFull && setShift('CUTI')}
                disabled={isCutiQuotaFull}
                className={`p-3.5 rounded-xl border-2 flex items-center gap-3 text-left transition-all ${
                  isCutiQuotaFull
                    ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                    : shift === 'CUTI'
                      ? 'border-emerald-500 bg-emerald-50/90 shadow-sm ring-2 ring-emerald-200/60'
                      : 'border-slate-200 hover:border-emerald-300 bg-white'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <CalendarCheck2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 text-sm">CUTI</div>
                  <div className="text-xs text-slate-500 truncate">
                    {isCutiQuotaFull
                      ? `Penuh (${usedLeave}/${maxLeave})`
                      : `Pakai ${usedLeave}/${maxLeave} thn`}
                  </div>
                </div>
              </button>
            </div>

            {isCutiQuotaFull && (
              <div className="mt-2.5 flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  Batas cuti {maxLeave} kali di tahun {year} untuk {employeeName} sudah habis.
                </span>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="note" className="block text-sm font-semibold text-slate-800 mb-1.5">
              Catatan {shift === 'CUTI' ? '(disarankan)' : '(opsional)'}
            </label>
            <textarea
              id="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              placeholder={
                shift === 'CUTI'
                  ? 'Contoh: Cuti disetujui admin - acara keluarga'
                  : 'Contoh: sakit, izin, tukar shift'
              }
              rows={2}
              maxLength={100}
              disabled={loading}
            />
            <div className="text-xs text-slate-400 mt-1 text-right">
              {note.length}/100 karakter
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
            {hasOverride && (
              <button
                type="button"
                onClick={handleRemoveOverride}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl hover:bg-rose-100 disabled:opacity-50 transition-colors"
                disabled={loading}
              >
                <RotateCcw className="w-4 h-4" />
                <span>Kembalikan ke Pola</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 disabled:opacity-50 transition-colors"
              disabled={loading}
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50 shadow-sm transition-colors"
              disabled={loading || (shift === 'CUTI' && isCutiQuotaFull)}
            >
              {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>

          <div className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 space-y-1 border border-slate-100">
            <p>• Perubahan hanya berlaku untuk tanggal ini tanpa menggeser pola.</p>
            <p>• Pilihan <strong>CUTI</strong> otomatis menghitung kuota maksimal {maxLeave}x/tahun.</p>
          </div>
        </form>
      </div>
    </div>
  )
}
