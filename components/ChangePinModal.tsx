'use client'

import { useState, useEffect } from 'react'
import { X } from 'lucide-react'

interface ChangePinModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function ChangePinModal({ isOpen, onClose }: ChangePinModalProps) {
  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  useEffect(() => {
    if (isOpen) {
      setCurrentPin('')
      setNewPin('')
      setConfirmPin('')
      setError('')
      setSuccessMsg('')
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccessMsg('')

    if (!/^\d{4,8}$/.test(newPin)) {
      setError('PIN baru harus 4-8 digit angka')
      return
    }

    if (newPin !== confirmPin) {
      setError('Konfirmasi PIN baru tidak cocok')
      return
    }

    setLoading(true)
    try {
      const response = await fetch('/api/admin/pin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPin, newPin }),
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Gagal mengubah PIN')
      }

      setSuccessMsg('PIN admin berhasil diubah.')
      setCurrentPin('')
      setNewPin('')
      setConfirmPin('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengubah PIN')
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
        className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-md w-full border border-slate-200/80 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center p-4 sm:p-5 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-900">Ubah PIN Admin</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-xl text-slate-500"
            disabled={loading}
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <div>
            <label htmlFor="current-pin" className="block text-sm font-semibold text-slate-700 mb-1.5">
              PIN Saat Ini
            </label>
            <input
              type="password"
              id="current-pin"
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Masukkan PIN saat ini"
              maxLength={8}
              pattern="\d*"
              inputMode="numeric"
              disabled={loading}
              required
            />
          </div>

          <div>
            <label htmlFor="new-pin" className="block text-sm font-semibold text-slate-700 mb-1.5">
              PIN Baru (4-8 digit angka)
            </label>
            <input
              type="password"
              id="new-pin"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Masukkan PIN baru"
              maxLength={8}
              pattern="\d*"
              inputMode="numeric"
              disabled={loading}
              required
            />
          </div>

          <div>
            <label htmlFor="confirm-pin" className="block text-sm font-semibold text-slate-700 mb-1.5">
              Ulangi PIN Baru
            </label>
            <input
              type="password"
              id="confirm-pin"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Ulangi PIN baru"
              maxLength={8}
              pattern="\d*"
              inputMode="numeric"
              disabled={loading}
              required
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm">
              {successMsg}
            </div>
          )}

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 disabled:opacity-50"
              disabled={loading}
            >
              Tutup
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50 shadow-sm"
              disabled={loading}
            >
              {loading ? 'Menyimpan...' : 'Simpan PIN'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
