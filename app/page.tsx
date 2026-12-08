'use client'

import { useState, useEffect } from 'react'
import {
  Calendar,
  CalendarCheck2,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  Users,
} from 'lucide-react'
import ScheduleTable from '@/components/ScheduleTable'
import AdminLoginModal from '@/components/AdminLoginModal'
import ManagePatternsModal from '@/components/ManagePatternsModal'
import ManageEmployeesModal from '@/components/ManageEmployeesModal'
import ManageLeaveModal from '@/components/ManageLeaveModal'
import ChangePinModal from '@/components/ChangePinModal'
import { getJakartaCurrentMonth, MAX_ANNUAL_LEAVE } from '@/lib/utils/shift-calculator'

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
  const [showLeaveModal, setShowLeaveModal] = useState(false)
  const [showChangePinModal, setShowChangePinModal] = useState(false)
  const [scheduleRefreshKey, setScheduleRefreshKey] = useState(0)
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getJakartaCurrentMonth())

  const currentMonth = getJakartaCurrentMonth()
  const isViewingCurrentMonth = selectedMonth === currentMonth
  const selectedYear = Number(selectedMonth.slice(0, 4))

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
    <main className="min-h-screen bg-gradient-to-b from-slate-50 via-slate-50 to-indigo-50/30 px-3 py-4 sm:px-6 sm:py-7 overflow-x-hidden">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Top App Header Card */}
        <header className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 sm:p-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            {/* Title + Month Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 flex-1">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white flex items-center justify-center shadow-sm shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                      Jadwal Shift Toko
                    </h1>
                    {isAdmin && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] rounded-full font-bold">
                        <ShieldCheck className="w-3 h-3" />
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Pantau jadwal shift &amp; kuota cuti tahunan karyawan
                  </p>
                </div>
              </div>

              {/* Month Navigation Pill */}
              <div className="flex items-center justify-between sm:justify-end gap-2">
                <div className="inline-flex items-center bg-slate-100/90 border border-slate-200/80 rounded-xl p-1 flex-1 sm:flex-initial justify-between">
                  <button
                    type="button"
                    onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
                    className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition-all"
                    aria-label="Bulan Sebelumnya"
                    title="Bulan Sebelumnya"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <span className="px-3 text-sm sm:text-base font-bold text-slate-900 whitespace-nowrap">
                    {formatMonthLabel(selectedMonth)}
                  </span>

                  <button
                    type="button"
                    onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
                    className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition-all"
                    aria-label="Bulan Berikutnya"
                    title="Bulan Berikutnya"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedMonth(getJakartaCurrentMonth())}
                  className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all shrink-0 ${
                    isViewingCurrentMonth
                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm'
                  }`}
                >
                  Hari Ini
                </button>
              </div>
            </div>

            {/* Admin Action Buttons */}
            {isAdmin && (
              <div className="pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowLeaveModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 font-semibold shadow-sm transition-colors"
                >
                  <CalendarCheck2 className="w-4 h-4" />
                  <span>Kelola Cuti</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPatternsModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 font-semibold shadow-sm transition-colors"
                >
                  <CalendarRange className="w-4 h-4" />
                  <span>Atur Pola</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowEmployeesModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm bg-slate-800 text-white rounded-xl hover:bg-slate-900 font-semibold shadow-sm transition-colors"
                >
                  <Users className="w-4 h-4" />
                  <span>Karyawan</span>
                </button>

                <div className="flex items-center gap-2 col-span-2 sm:col-span-1">
                  <button
                    type="button"
                    onClick={() => setShowChangePinModal(true)}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm bg-slate-100 text-slate-700 rounded-xl hover:bg-slate-200 font-semibold transition-colors"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>Ubah PIN</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm bg-rose-50 text-rose-700 border border-rose-200 rounded-xl hover:bg-rose-100 font-semibold transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Keluar</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Admin Mode Helper Banner */}
        {isAdmin && (
          <div className="px-4 py-3 bg-indigo-50/90 border border-indigo-200/80 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm text-indigo-900">
            <p>
              <strong>Mode Admin Aktif:</strong> Ketuk sel jadwal untuk mengubah shift atau
              memasang <strong>CUTI</strong> (jika permintaan karyawan disetujui, maks.{' '}
              {MAX_ANNUAL_LEAVE}x/tahun).
            </p>
          </div>
        )}

        {/* Schedule Content */}
        <ScheduleTable
          month={selectedMonth}
          isAdmin={isAdmin}
          refreshKey={scheduleRefreshKey}
        />

        {/* Legend Card */}
        <section className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-4 sm:p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Keterangan Shift &amp; Penanda
          </h3>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs sm:text-sm">
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70">
              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs">
                P
              </span>
              <div>
                <div className="font-semibold text-slate-800">Pagi</div>
                <div className="text-[11px] text-slate-500">07.00 - 15.00</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-sky-50/70 border border-sky-200/70">
              <span className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-900 border border-sky-300 font-bold text-xs">
                S
              </span>
              <div>
                <div className="font-semibold text-slate-800">Siang</div>
                <div className="text-[11px] text-slate-500">14.00 - 22.00</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-rose-50/70 border border-rose-200/70">
              <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-900 border border-rose-300 font-bold text-xs">
                OFF
              </span>
              <div>
                <div className="font-semibold text-slate-800">Off</div>
                <div className="text-[11px] text-slate-500">Libur siklus</div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
              <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-[11px]">
                CUTI
              </span>
              <div>
                <div className="font-semibold text-slate-800">Cuti</div>
                <div className="text-[11px] text-slate-500">
                  Maks. {MAX_ANNUAL_LEAVE}x / tahun
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
              <span>Titik merah: Ada catatan (ketuk untuk baca)</span>
            </div>
            {isAdmin && (
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 inline-block" />
                <span>Titik biru: Perubahan manual (override)</span>
              </div>
            )}
          </div>
        </section>

        {/* Footer */}
        <footer className="py-2 text-center">
          {!isAdmin ? (
            <button
              type="button"
              onClick={() => setShowLoginModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-white rounded-xl border border-transparent hover:border-slate-200 transition-all"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Masuk Admin</span>
            </button>
          ) : (
            <div className="text-xs text-slate-400">
              Aplikasi Jadwal Shift Toko &copy; {new Date().getFullYear()}
            </div>
          )}
        </footer>
      </div>

      {/* Modals */}
      <AdminLoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onLoginSuccess={handleLoginSuccess}
      />

      <ManageLeaveModal
        isOpen={showLeaveModal}
        initialYear={selectedYear}
        onClose={() => setShowLeaveModal(false)}
        onLeaveChanged={() => setScheduleRefreshKey((k) => k + 1)}
      />

      <ManagePatternsModal
        isOpen={showPatternsModal}
        onClose={() => setShowPatternsModal(false)}
        onPatternChanged={() => setScheduleRefreshKey((k) => k + 1)}
      />

      <ManageEmployeesModal
        isOpen={showEmployeesModal}
        onClose={() => setShowEmployeesModal(false)}
        onEmployeesChanged={() => setScheduleRefreshKey((k) => k + 1)}
      />

      <ChangePinModal
        isOpen={showChangePinModal}
        onClose={() => setShowChangePinModal(false)}
      />
    </main>
  )
}
