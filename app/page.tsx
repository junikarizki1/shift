'use client'

import { useState, useEffect } from 'react'
import ScheduleTable from '@/components/ScheduleTable'
import AdminLoginModal from '@/components/AdminLoginModal'
import ManagePatternsModal from '@/components/ManagePatternsModal'
import ManageEmployeesModal from '@/components/ManageEmployeesModal'
import ChangePinModal from '@/components/ChangePinModal'
import { getJakartaCurrentMonth } from '@/lib/utils/shift-calculator'

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

function formatMonthLabel(monthStr: string): string {
  const [year, month] = monthStr.split('-').map(Number)
  return `${MONTH_NAMES[month - 1] || ''} ${year}`
}

function shiftMonth(monthStr: string, delta: number): string {
  const [year, month] = monthStr.split('-').map(Number)
  const d = new Date(Date.UTC(year, month - 1 + delta, 1))
  const nextYear = d.getUTCFullYear()
  const nextMonth = String(d.getUTCMonth() + 1).padStart(2, '0')
  return `${nextYear}-${nextMonth}`
}

export default function Home() {
  const [isAdmin, setIsAdmin] = useState(false)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [showPatternsModal, setShowPatternsModal] = useState(false)
  const [showEmployeesModal, setShowEmployeesModal] = useState(false)
  const [showChangePinModal, setShowChangePinModal] = useState(false)
  const [scheduleRefreshKey, setScheduleRefreshKey] = useState(0)
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getJakartaCurrentMonth())

  useEffect(() => {
    const checkAdminStatus = async () => {
      try {
        const res = await fetch('/api/admin/session', { cache: 'no-store' })
        if (res.ok) {
          const data = await res.json()
          setIsAdmin(Boolean(data.isAdmin))
        }
      } catch (error) {
        console.error('Error checking admin status:', error)
      }
    }

    checkAdminStatus()
  }, [])

  const handleLoginSuccess = () => {
    setIsAdmin(true)
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' })
      setIsAdmin(false)
    } catch (error) {
      console.error('Logout error:', error)
    }
  }

  return (
    <main className="min-h-screen p-4 md:p-8 overflow-x-hidden">
      <div className="max-w-7xl mx-auto">
        <header className="mb-6">
          <div className="flex flex-wrap justify-between items-start gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Jadwal Shift</h1>
              <div className="flex flex-wrap items-center gap-3 mt-2">
                <h2 className="text-lg md:text-xl font-semibold text-gray-700">
                  {formatMonthLabel(selectedMonth)}
                </h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setSelectedMonth(m => shiftMonth(m, -1))}
                    className="px-3 py-1.5 bg-gray-200 rounded text-sm hover:bg-gray-300"
                  >
                    Bulan Sebelumnya
                  </button>
                  <button
                    onClick={() => setSelectedMonth(getJakartaCurrentMonth())}
                    className="px-3 py-1.5 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
                  >
                    Hari Ini
                  </button>
                  <button
                    onClick={() => setSelectedMonth(m => shiftMonth(m, 1))}
                    className="px-3 py-1.5 bg-gray-200 rounded text-sm hover:bg-gray-300"
                  >
                    Bulan Berikutnya
                  </button>
                </div>
              </div>
            </div>

            {isAdmin ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 bg-green-100 text-green-800 text-sm rounded-full font-medium">
                  Mode Admin
                </span>
                <button
                  onClick={() => setShowPatternsModal(true)}
                  className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 font-medium"
                >
                  Atur Pola
                </button>
                <button
                  onClick={() => setShowEmployeesModal(true)}
                  className="px-3 py-1.5 text-sm bg-indigo-600 text-white rounded hover:bg-indigo-700 font-medium"
                >
                  Kelola Karyawan
                </button>
                <button
                  onClick={() => setShowChangePinModal(true)}
                  className="px-3 py-1.5 text-sm bg-gray-200 text-gray-800 rounded hover:bg-gray-300 font-medium"
                >
                  Ubah PIN
                </button>
                <button
                  onClick={handleLogout}
                  className="px-3 py-1.5 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200"
                >
                  Keluar
                </button>
              </div>
            ) : null}
          </div>
        </header>

        {isAdmin && (
          <div className="mb-6 p-4 bg-blue-50 rounded-lg flex flex-wrap items-center justify-between gap-3">
            <p className="text-blue-800 text-sm">
              <strong>Mode Admin Aktif:</strong> Ketuk sel pada tabel untuk mengubah shift atau menambahkan catatan. Gunakan tombol &quot;Atur Pola&quot; untuk mengelola pola 6 hari.
            </p>
          </div>
        )}

        <ScheduleTable
          month={selectedMonth}
          isAdmin={isAdmin}
          refreshKey={scheduleRefreshKey}
        />

        <div className="mt-8 p-4 bg-white rounded-lg shadow">
          <h3 className="font-semibold mb-3">Legenda:</h3>
          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-yellow-200 rounded"></div>
              <span>P = Pagi 07.00-15.00</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-blue-200 rounded"></div>
              <span>S = Siang 14.00-22.00</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 bg-pink-200 rounded"></div>
              <span>OFF = Off</span>
            </div>
          </div>
        </div>

        <footer className="mt-8 text-center">
          {!isAdmin ? (
            <button
              onClick={() => setShowLoginModal(true)}
              className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800"
            >
              Masuk Admin
            </button>
          ) : (
            <div className="text-sm text-gray-600">
              Aplikasi Jadwal Shift Toko &copy; {new Date().getFullYear()}
            </div>
          )}
        </footer>
      </div>

      <AdminLoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onLoginSuccess={handleLoginSuccess}
      />

      <ManagePatternsModal
        isOpen={showPatternsModal}
        onClose={() => setShowPatternsModal(false)}
        onPatternChanged={() => setScheduleRefreshKey(k => k + 1)}
      />

      <ManageEmployeesModal
        isOpen={showEmployeesModal}
        onClose={() => setShowEmployeesModal(false)}
        onEmployeesChanged={() => setScheduleRefreshKey(k => k + 1)}
      />

      <ChangePinModal
        isOpen={showChangePinModal}
        onClose={() => setShowChangePinModal(false)}
      />
    </main>
  )
}
