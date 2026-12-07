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
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-lg font-semibold text-gray-900">Ubah PIN Admin</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded"
            disabled={loading}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="current-pin" className="block text-sm font-medium text-gray-700 mb-1">
              PIN Saat Ini
            </label>
            <input
              type="password"
              id="current-pin"
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Masukkan PIN saat ini"
              maxLength={8}
              pattern="\d*"
              inputMode="numeric"
              disabled={loading}
              required
            />
          </div>

          <div>
            <label htmlFor="new-pin" className="block text-sm font-medium text-gray-700 mb-1">
              PIN Baru (4-8 digit angka)
            </label>
            <input
              type="password"
              id="new-pin"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Masukkan PIN baru"
              maxLength={8}
              pattern="\d*"
              inputMode="numeric"
              disabled={loading}
              required
            />
          </div>

          <div>
            <label htmlFor="confirm-pin" className="block text-sm font-medium text-gray-700 mb-1">
              Ulangi PIN Baru
            </label>
            <input
              type="password"
              id="confirm-pin"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ulangi PIN baru"
              maxLength={8}
              pattern="\d*"
              inputMode="numeric"
              disabled={loading}
              required
            />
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

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 disabled:opacity-50"
              disabled={loading}
            >
              Tutup
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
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
