'use client'

import { useState, useEffect } from 'react'
import { X } from 'lucide-react'

interface EditShiftModalProps {
  isOpen: boolean
  onClose: () => void
  employeeName: string
  date: string
  currentShift: 'P' | 'S' | 'OFF' | null
  currentNote?: string
  hasOverride: boolean
  onSave: (shift: 'P' | 'S' | 'OFF', note?: string) => Promise<void>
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
  onSave,
  onRemoveOverride,
}: EditShiftModalProps) {
  const [shift, setShift] = useState<'P' | 'S' | 'OFF'>(currentShift || 'P')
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

  const formatDate = (dateStr: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr
    const [year, month, day] = dateStr.split('-').map(Number)
    const utcDate = new Date(Date.UTC(year, month - 1, day))
    const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
    const dayName = dayNames[utcDate.getUTCDay()]

    return `${dayName}, ${day}/${month}/${year}`
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      await onSave(shift, note.trim() || undefined)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleRemoveOverride = async () => {
    if (!confirm('Kembalikan shift ke pola asli?')) return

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
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-4 border-b">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Edit Shift</h2>
            <p className="text-sm text-gray-600">{employeeName}</p>
            <p className="text-sm text-gray-600">{formatDate(date)}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded"
            disabled={loading}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Pilih Shift
            </label>
            <div className="grid grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setShift('P')}
                className={`p-4 rounded-lg border-2 flex flex-col items-center justify-center ${
                  shift === 'P'
                    ? 'border-yellow-500 bg-yellow-50'
                    : 'border-gray-200 hover:border-yellow-300'
                }`}
              >
                <div className="w-8 h-8 bg-yellow-200 rounded mb-2"></div>
                <span className="font-semibold text-gray-800">P</span>
                <span className="text-xs text-gray-600">Pagi</span>
                <span className="text-xs text-gray-500">07.00-15.00</span>
              </button>

              <button
                type="button"
                onClick={() => setShift('S')}
                className={`p-4 rounded-lg border-2 flex flex-col items-center justify-center ${
                  shift === 'S'
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-blue-300'
                }`}
              >
                <div className="w-8 h-8 bg-blue-200 rounded mb-2"></div>
                <span className="font-semibold text-gray-800">S</span>
                <span className="text-xs text-gray-600">Siang</span>
                <span className="text-xs text-gray-500">14.00-22.00</span>
              </button>

              <button
                type="button"
                onClick={() => setShift('OFF')}
                className={`p-4 rounded-lg border-2 flex flex-col items-center justify-center ${
                  shift === 'OFF'
                    ? 'border-pink-500 bg-pink-50'
                    : 'border-gray-200 hover:border-pink-300'
                }`}
              >
                <div className="w-8 h-8 bg-pink-200 rounded mb-2"></div>
                <span className="font-semibold text-gray-800">OFF</span>
                <span className="text-xs text-gray-600">Off</span>
              </button>
            </div>
          </div>

          <div className="mb-6">
            <label htmlFor="note" className="block text-sm font-medium text-gray-700 mb-2">
              Catatan (opsional)
            </label>
            <textarea
              id="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Contoh: sakit, izin, tukar shift"
              rows={3}
              maxLength={100}
              disabled={loading}
            />
            <div className="text-xs text-gray-500 mt-1 text-right">
              {note.length}/100 karakter
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-100 text-red-800 rounded text-sm">
              {error}
            </div>
          )}

          <div className="flex gap-3">
            {hasOverride && (
              <button
                type="button"
                onClick={handleRemoveOverride}
                className="flex-1 px-4 py-2 text-red-700 bg-red-100 rounded-md hover:bg-red-200 disabled:opacity-50"
                disabled={loading}
              >
                Kembalikan ke Pola
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 disabled:opacity-50"
              disabled={loading}
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-white bg-blue-500 rounded-md hover:bg-blue-600 disabled:opacity-50"
              disabled={loading}
            >
              {loading ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>

          <div className="mt-4 text-xs text-gray-500">
            <p>• Override hanya berlaku untuk tanggal ini</p>
            <p>• Hari-hari berikutnya tetap mengikuti pola</p>
            <p>• Override dapat dihapus dengan tombol &quot;Kembalikan ke Pola&quot;</p>
          </div>
        </form>
      </div>
    </div>
  )
}
