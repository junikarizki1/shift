"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { X } from "lucide-react";
import EditShiftModal from "./EditShiftModal";
import {
  formatDateYMD,
  getDayOfWeekUTC,
  getDaysInMonth,
  getJakartaToday,
} from "@/lib/utils/shift-calculator";

interface Employee {
  id: number;
  name: string;
  sortOrder: number;
  active: boolean;
}

interface DayShiftItem {
  employeeId: number;
  shift: "P" | "S" | "OFF" | null;
  source: "pattern" | "override" | "none";
  note?: string;
}

interface DaySchedule {
  date: string;
  shifts: DayShiftItem[];
}

interface ScheduleApiResponse {
  month: string;
  employees: Employee[];
  schedule: DaySchedule[];
  totalDays: number;
  error?: string;
}

interface DayInfo {
  date: string;
  dayNumber: number;
  dayName: string;
  isToday: boolean;
  isSunday: boolean;
}

interface ScheduleTableProps {
  month: string; // YYYY-MM
  isAdmin: boolean;
  refreshKey?: number;
}

const DAY_NAMES = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function buildMonthDays(month: string, todayStr: string): DayInfo[] {
  const [year, monthNum] = month.split("-").map(Number);
  if (!year || !monthNum) return [];

  const totalDays = getDaysInMonth(year, monthNum);
  const daysArray: DayInfo[] = [];

  for (let day = 1; day <= totalDays; day++) {
    const date = formatDateYMD(year, monthNum, day);
    const dayOfWeek = getDayOfWeekUTC(date);

    daysArray.push({
      date,
      dayNumber: day,
      dayName: DAY_NAMES[dayOfWeek],
      isToday: date === todayStr,
      isSunday: dayOfWeek === 0,
    });
  }

  return daysArray;
}

export default function ScheduleTable({
  month,
  isAdmin,
  refreshKey = 0,
}: ScheduleTableProps) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shiftMap, setShiftMap] = useState<Map<string, DayShiftItem>>(
    new Map(),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const todayHeaderRef = useRef<HTMLTableCellElement | null>(null);

  const [editModal, setEditModal] = useState<{
    isOpen: boolean;
    employeeId: number | null;
    employeeName: string;
    date: string;
    currentShift: "P" | "S" | "OFF" | null;
    currentNote?: string;
    hasOverride: boolean;
  }>({
    isOpen: false,
    employeeId: null,
    employeeName: "",
    date: "",
    currentShift: null,
    hasOverride: false,
  });

  const [noteModal, setNoteModal] = useState<{
    isOpen: boolean;
    employeeName: string;
    date: string;
    shift: "P" | "S" | "OFF" | null;
    note: string;
  }>({
    isOpen: false,
    employeeName: "",
    date: "",
    shift: null,
    note: "",
  });

  const todayStr = getJakartaToday();
  const days = buildMonthDays(month, todayStr);

  const fetchSchedule = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/schedule?month=${encodeURIComponent(month)}`,
        {
          cache: "no-store",
        },
      );
      const data: ScheduleApiResponse = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Gagal memuat jadwal");
      }

      const nextMap = new Map<string, DayShiftItem>();
      for (const day of data.schedule) {
        for (const item of day.shifts) {
          nextMap.set(`${item.employeeId}-${day.date}`, item);
        }
      }

      setEmployees(data.employees);
      setShiftMap(nextMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat jadwal");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule, refreshKey]);

  useEffect(() => {
    if (!loading && todayHeaderRef.current) {
      todayHeaderRef.current.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }
  }, [loading, month]);

  const getShiftForCell = (
    employeeId: number,
    date: string,
  ): DayShiftItem | undefined => {
    return shiftMap.get(`${employeeId}-${date}`);
  };

  const getShiftColor = (shift?: "P" | "S" | "OFF" | null) => {
    switch (shift) {
      case "P":
        return "bg-yellow-100 hover:bg-yellow-200";
      case "S":
        return "bg-blue-100 hover:bg-blue-200";
      case "OFF":
        return "bg-pink-100 hover:bg-pink-200";
      default:
        return "bg-gray-100 hover:bg-gray-200";
    }
  };

  const handleCellClick = (employeeId: number, date: string) => {
    const employee = employees.find((e) => e.id === employeeId);
    const cellShift = getShiftForCell(employeeId, date);

    if (!isAdmin) {
      if (cellShift?.note) {
        setNoteModal({
          isOpen: true,
          employeeName: employee?.name || "",
          date,
          shift: cellShift.shift,
          note: cellShift.note,
        });
      }
      return;
    }

    setEditModal({
      isOpen: true,
      employeeId,
      employeeName: employee?.name || "",
      date,
      currentShift: cellShift?.shift || null,
      currentNote: cellShift?.note,
      hasOverride: cellShift?.source === "override",
    });
  };

  const handleSaveShift = async (shift: "P" | "S" | "OFF", note?: string) => {
    const { employeeId, date } = editModal;
    if (!employeeId) return;

    const response = await fetch("/api/admin/override", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeeId, date, shift, note }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Gagal menyimpan override");
    }

    await fetchSchedule();
  };

  const handleRemoveOverride = async () => {
    const { employeeId, date } = editModal;
    if (!employeeId) return;

    const response = await fetch(
      `/api/admin/override?employeeId=${employeeId}&date=${encodeURIComponent(date)}`,
      { method: "DELETE" },
    );

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Gagal menghapus override");
    }

    await fetchSchedule();
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-8 text-center text-gray-600">
        Memuat jadwal shift...
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow p-6 text-center">
        <p className="text-red-600 font-medium mb-3">{error}</p>
        <button
          onClick={fetchSchedule}
          className="px-4 py-2 bg-blue-500 text-white text-sm rounded hover:bg-blue-600"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  if (employees.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-8 text-center text-gray-600">
        Belum ada karyawan aktif. Jalankan seed database atau tambahkan karyawan
        terlebih dahulu.
      </div>
    );
  }

  return (
    <>
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto max-h-[75vh]">
          <table className="min-w-full divide-y divide-gray-200 border-collapse">
            <thead className="sticky top-0 z-20 bg-white">
              <tr>
                {/* Sticky name column header */}
                <th className="sticky left-0 top-0 z-30 bg-white p-3 text-left text-sm font-semibold text-gray-900 border-r border-b border-gray-200 min-w-[120px]">
                  Nama
                </th>

                {/* Date headers */}
                {days.map((day) => (
                  <th
                    key={day.date}
                    ref={day.isToday ? todayHeaderRef : null}
                    className={`p-2 text-center text-sm font-medium border-b border-gray-200 min-w-[44px] ${
                      day.isToday
                        ? "bg-blue-50 border-b-2 border-blue-500"
                        : "bg-white"
                    } ${day.isSunday ? "text-red-500" : "text-gray-700"}`}
                  >
                    <div className="flex flex-col items-center">
                      <span className="text-xs">{day.dayName}</span>
                      <span className="text-base md:text-lg font-bold">
                        {day.dayNumber}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {employees.map((employee) => (
                <tr key={employee.id} className="hover:bg-gray-50">
                  {/* Sticky name column */}
                  <td className="sticky left-0 z-10 bg-white p-3 font-medium text-gray-900 border-r border-gray-200 whitespace-nowrap">
                    {employee.name}
                  </td>

                  {/* Shift cells */}
                  {days.map((day) => {
                    const cellShift = getShiftForCell(employee.id, day.date);
                    const hasNote = Boolean(cellShift?.note);
                    const hasOverride = cellShift?.source === "override";

                    return (
                      <td
                        key={`${employee.id}-${day.date}`}
                        onClick={() => handleCellClick(employee.id, day.date)}
                        className={`p-1.5 text-center border border-gray-100 relative min-w-[44px] ${
                          isAdmin || hasNote
                            ? "cursor-pointer"
                            : "cursor-default"
                        } ${getShiftColor(cellShift?.shift ?? null)} ${
                          day.isToday ? "ring-1 ring-inset ring-blue-300" : ""
                        } ${isAdmin && hasOverride ? "ring-1 ring-blue-500" : ""}`}
                        title={
                          hasNote
                            ? `Catatan: ${cellShift?.note}`
                            : isAdmin
                              ? "Klik untuk edit"
                              : ""
                        }
                      >
                        <div className="flex flex-col items-center justify-center h-10">
                          <span className="font-semibold text-sm text-gray-800">
                            {cellShift?.shift || "-"}
                          </span>
                          {hasNote && (
                            <div className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
                          )}
                          {isAdmin && hasOverride && (
                            <div className="absolute bottom-1 right-1 w-2 h-2 bg-blue-500 rounded-full" />
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <EditShiftModal
        isOpen={editModal.isOpen}
        onClose={() => setEditModal((prev) => ({ ...prev, isOpen: false }))}
        employeeName={editModal.employeeName}
        date={editModal.date}
        currentShift={editModal.currentShift}
        currentNote={editModal.currentNote}
        hasOverride={editModal.hasOverride}
        onSave={handleSaveShift}
        onRemoveOverride={handleRemoveOverride}
      />

      {noteModal.isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4"
          onClick={() => setNoteModal((prev) => ({ ...prev, isOpen: false }))}
        >
          <div
            className="bg-white rounded-lg shadow-xl max-w-sm w-full p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start mb-3">
              <div>
                <h3 className="font-semibold text-gray-900">
                  {noteModal.employeeName}
                </h3>
                <p className="text-xs text-gray-500">
                  {noteModal.date} · Shift: {noteModal.shift || "-"}
                </p>
              </div>
              <button
                onClick={() =>
                  setNoteModal((prev) => ({ ...prev, isOpen: false }))
                }
                className="p-1 hover:bg-gray-100 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-gray-50 rounded border text-sm text-gray-800">
              {noteModal.note}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
