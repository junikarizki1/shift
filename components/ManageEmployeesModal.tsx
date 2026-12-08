'use client'

import { useState, useEffect, useCallback } from 'react'
import { X, ArrowUp, ArrowDown, Plus } from 'lucide-react'

interface EmployeeItem {
  id: number
  name: string
  sortOrder: number
  active: boolean
}

interface ManageEmployeesModalProps {
  isOpen: boolean
  onClose: () => void
  onEmployeesChanged: () => void
}

export default function ManageEmployeesModal({
  isOpen,
  onClose,
  onEmployeesChanged,
}: ManageEmployeesModalProps) {
  const [employees, setEmployees] = useState<EmployeeItem[]>([])
  const [draftNames, setDraftNames] = useState<Record<number, string>>({})
  const [newName, setNewName] = useState('')
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState<number | 'add' | null>(null)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const fetchEmployees = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/admin/employees', { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memuat daftar karyawan')
      }
      const list: EmployeeItem[] = data.employees || []
      setEmployees(list)
      const namesMap: Record<number, string> = {}
      for (const emp of list) {
        namesMap[emp.id] = emp.name
      }
      setDraftNames(namesMap)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar karyawan')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isOpen) {
      setError('')
      setSuccessMsg('')
      setNewName('')
      fetchEmployees()
    }
  }, [isOpen, fetchEmployees])

  if (!isOpen) return null

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newName.trim()
    if (!trimmed) return

    setBusyId('add')
    setError('')
    setSuccessMsg('')
    try {
      const res = await fetch('/api/admin/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menambah karyawan')
      }
      setNewName('')
      setSuccessMsg(`Karyawan "${trimmed}" berhasil ditambahkan.`)
      await fetchEmployees()
      onEmployeesChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah karyawan')
    } finally {
      setBusyId(null)
    }
  }

  const handleSaveName = async (employee: EmployeeItem) => {
    const nextName = (draftNames[employee.id] ?? '').trim()
    if (!nextName) {
      setError('Nama karyawan tidak boleh kosong')
      return
    }
    if (nextName === employee.name) return

    setBusyId(employee.id)
    setError('')
    setSuccessMsg('')
    try {
      const res = await fetch(`/api/admin/employees/${employee.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: nextName }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengubah nama karyawan')
      }
      setSuccessMsg(`Nama diubah menjadi "${nextName}".`)
      await fetchEmployees()
      onEmployeesChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah nama karyawan')
    } finally {
      setBusyId(null)
    }
  }

  const handleToggleActive = async (employee: EmployeeItem) => {
    const nextActive = !employee.active
    if (
      !nextActive &&
      !confirm(`Nonaktifkan "${employee.name}"? Karyawan nonaktif disembunyikan dari tabel jadwal, tetapi datanya tidak dihapus.`)
    ) {
      return
    }

    setBusyId(employee.id)
    setError('')
    setSuccessMsg('')
    try {
      const res = await fetch(`/api/admin/employees/${employee.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: nextActive }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengubah status karyawan')
      }
      setSuccessMsg(
        nextActive
          ? `"${employee.name}" diaktifkan kembali.`
          : `"${employee.name}" dinonaktifkan.`
      )
      await fetchEmployees()
      onEmployeesChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status karyawan')
    } finally {
      setBusyId(null)
    }
  }

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= employees.length) return

    const current = employees[index]
    const neighbor = employees[targetIndex]

    // Ensure distinct sortOrder values when swapping
    const currentNewOrder =
      current.sortOrder === neighbor.sortOrder ? targetIndex + 1 : neighbor.sortOrder
    const neighborNewOrder =
      current.sortOrder === neighbor.sortOrder ? index + 1 : current.sortOrder

    setBusyId(current.id)
    setError('')
    setSuccessMsg('')
    try {
      const [res1, res2] = await Promise.all([
        fetch(`/api/admin/employees/${current.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sortOrder: currentNewOrder }),
        }),
        fetch(`/api/admin/employees/${neighbor.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sortOrder: neighborNewOrder }),
        }),
      ])

      if (!res1.ok || !res2.ok) {
        throw new Error('Gagal mengubah urutan karyawan')
      }

      await fetchEmployees()
      onEmployeesChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah urutan karyawan')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center z-50 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl max-w-xl w-full max-h-[92vh] flex flex-col border border-slate-200/80"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center p-4 sm:p-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Kelola Karyawan</h2>
            <p className="text-xs text-slate-500">
              Ubah nama, atur urutan tampil, tambah, atau nonaktifkan karyawan.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-xl text-slate-500"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 md:p-6 overflow-y-auto space-y-5">
          {/* Add employee form */}
          <form onSubmit={handleAddEmployee} className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama karyawan baru..."
              maxLength={50}
              disabled={busyId !== null}
              className="flex-1 px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            />
            <button
              type="submit"
              disabled={busyId !== null || !newName.trim()}
              className="px-4 py-2.5 bg-indigo-600 text-white text-sm font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah</span>
            </button>
          </form>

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

          {/* Employee list */}
          {loading ? (
            <div className="text-sm text-gray-500 text-center py-4">
              Memuat daftar karyawan...
            </div>
          ) : employees.length === 0 ? (
            <div className="text-sm text-gray-500 text-center py-4">
              Belum ada data karyawan.
            </div>
          ) : (
            <div className="space-y-2">
              {employees.map((emp, idx) => {
                const draft = draftNames[emp.id] ?? emp.name
                const isChanged = draft.trim() !== emp.name && draft.trim().length > 0
                const isBusy = busyId === emp.id

                return (
                  <div
                    key={emp.id}
                    className={`p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center gap-2 ${
                      emp.active ? 'bg-white border-gray-200' : 'bg-gray-50 border-gray-200 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMove(idx, -1)}
                        disabled={idx === 0 || busyId !== null}
                        className="p-1.5 border rounded hover:bg-gray-100 disabled:opacity-30"
                        title="Naikkan urutan"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(idx, 1)}
                        disabled={idx === employees.length - 1 || busyId !== null}
                        className="p-1.5 border rounded hover:bg-gray-100 disabled:opacity-30"
                        title="Turunkan urutan"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex-1 flex items-center gap-2">
                      <input
                        type="text"
                        value={draft}
                        onChange={(e) =>
                          setDraftNames(prev => ({ ...prev, [emp.id]: e.target.value }))
                        }
                        maxLength={50}
                        disabled={busyId !== null}
                        className="flex-1 px-2.5 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      {!emp.active && (
                        <span className="px-2 py-0.5 text-xs bg-gray-200 text-gray-700 rounded">
                          Nonaktif
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => handleSaveName(emp)}
                        disabled={!isChanged || busyId !== null}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded ${
                          isChanged
                            ? 'bg-blue-600 text-white hover:bg-blue-700'
                            : 'bg-gray-100 text-gray-400'
                        } disabled:opacity-60`}
                      >
                        {isBusy ? '...' : 'Simpan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(emp)}
                        disabled={busyId !== null}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded ${
                          emp.active
                            ? 'bg-red-50 text-red-700 hover:bg-red-100'
                            : 'bg-green-50 text-green-700 hover:bg-green-100'
                        } disabled:opacity-50`}
                      >
                        {emp.active ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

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
