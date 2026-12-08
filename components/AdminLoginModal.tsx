'use client'

import { useState } from 'react'
import { X } from 'lucide-react'

interface AdminLoginModalProps {
  isOpen: boolean
  onClose: () => void
  onLoginSuccess: () => void
}

export default function AdminLoginModal({ isOpen, onClose, onLoginSuccess }: AdminLoginModalProps) {
  const [pin, setPin] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null)

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    setAttemptsLeft(null)

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      })

      const data = await response.json()

      if (response.ok) {
        onLoginSuccess()
        onClose()
        setPin('')
      } else {
        setError(data.error || 'Login gagal')
        if (data.attemptsLeft !== undefined) {
          setAttemptsLeft(data.attemptsLeft)
        }
      }
    } catch (err) {
      setError('Terjadi kesalahan saat login')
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
        className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-md w-full border border-slate-200/80 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center p-4 sm:p-5 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-900">Masuk Admin</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-xl text-slate-500"
            disabled={loading}
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6">
          <div className="mb-4">
            <label htmlFor="pin" className="block text-sm font-semibold text-slate-700 mb-2">
              PIN Admin (4-8 digit)
            </label>
            <input
              type="password"
              id="pin"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-base tracking-widest focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Masukkan PIN"
              maxLength={8}
              pattern="\d*"
              inputMode="numeric"
              disabled={loading}
              required
            />
          </div>

          {error && (
            <div className={`mb-4 p-3 rounded-xl text-sm ${attemptsLeft === 0 ? 'bg-red-50 border border-red-200 text-red-700' : 'bg-amber-50 border border-amber-200 text-amber-800'}`}>
              {error}
              {attemptsLeft !== null && attemptsLeft > 0 && (
                <div className="mt-1 text-xs">
                  Percobaan tersisa: {attemptsLeft}
                </div>
              )}
            </div>
          )}

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 disabled:opacity-50"
              disabled={loading}
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50 shadow-sm"
              disabled={loading}
            >
              {loading ? 'Memproses...' : 'Masuk'}
            </button>
          </div>

          <div className="mt-4 text-xs text-slate-500 bg-slate-50 rounded-xl p-3 space-y-1 border border-slate-100">
            <p>• PIN harus 4-8 digit angka</p>
            <p>• Setelah 5 kali gagal, login akan terkunci selama 15 menit</p>
            <p>• Sesi login berlaku selama 30 hari</p>
          </div>
        </form>
      </div>
    </div>
  )
}