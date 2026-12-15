"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";

type ShiftType =
  | "WORK"
  | "FREE"
  | "STUDY_LEAVE"
  | "OTHER_LEAVE"
  | "CASUAL_DAY";

type AttendanceStatus = "PENDING" | "PRESENT" | "ABSENT" | "LATE";

interface DailyShift {
  id: string;
  date: string;
  type: ShiftType;
  startTime: string | null;
  endTime: string | null;
  attendanceStatus: AttendanceStatus;
  notes: string | null;
  employee: {
    id: string;
    fullName: string;
    role: string | null;
  };
}

const LEAVE_LABELS: Record<Exclude<ShiftType, "WORK">, string> = {
  FREE: "Libre",
  STUDY_LEAVE: "Lic. por estudio",
  OTHER_LEAVE: "Otras licencias",
  CASUAL_DAY: "Casual Day",
};

// Fecha local YYYY-MM-DD (evita el salto de UTC a las 21:00 en Argentina)
function getLocalToday(): string {
  return new Date().toLocaleDateString("en-CA");
}

function shiftDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  return dt.toLocaleDateString("en-CA");
}

export default function DailyAttendancePage() {
  const [today, setToday] = useState<string>("");
  const [date, setDate] = useState<string>("");
  const [shifts, setShifts] = useState<DailyShift[]>([]);
  const [loading, setLoading] = useState(true);
  const [showOffDuty, setShowOffDuty] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const fetchShifts = useCallback(async (targetDate: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/shifts/daily?date=${targetDate}`);
      const data = await res.json();
      setShifts(data.shifts ?? []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
  const localToday = getLocalToday();
  setToday(localToday);
  setDate(localToday);
  }, []);

  useEffect(() => {
  if (!date) return;
  fetchShifts(date);
}, [date, fetchShifts]);


  const updateAttendance = async (
    shift: DailyShift,
    nextStatus: AttendanceStatus
  ) => {
    // Si vuelve a tocar el mismo estado, regresa a PENDING
    const finalStatus: AttendanceStatus =
      shift.attendanceStatus === nextStatus ? "PENDING" : nextStatus;

    // Actualización optimista en UI
    setShifts((prev) =>
      prev.map((s) =>
        s.id === shift.id ? { ...s, attendanceStatus: finalStatus } : s
      )
    );

    try {
      const res = await fetch(`/api/shifts/${shift.id}/attendance`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attendanceStatus: finalStatus }),
      });
      if (!res.ok) throw new Error("Error al guardar");
    } catch {
      // Si falla, recargamos desde la DB
      fetchShifts(date);
    }
  };

  const saveNote = async (shiftId: string) => {
    const trimmed = noteDraft.trim() || null;
    setShifts((prev) =>
      prev.map((s) => (s.id === shiftId ? { ...s, notes: trimmed } : s))
    );
    setEditingNoteId(null);

    await fetch(`/api/shifts/${shiftId}/attendance`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes: trimmed }),
    });
  };

  const workShifts = shifts.filter((s) => s.type === "WORK");
  const offDutyShifts = shifts.filter((s) => s.type !== "WORK");

  const presentCount = workShifts.filter(
    (s) => s.attendanceStatus === "PRESENT"
  ).length;
  const absentCount = workShifts.filter(
    (s) => s.attendanceStatus === "ABSENT"
  ).length;
  const pendingCount = workShifts.length - presentCount - absentCount;

  return (
    <main className="max-w-2xl mx-auto p-4 pb-20 space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Asistencia diaria</h1>

        <div className="flex items-center gap-2">
          <Link
            href="/monthly"
            className="text-sm px-3 py-1.5 rounded-lg border bg-white text-gray-700 font-medium hover:bg-gray-50"
          >
            Mensual
          </Link>
          <Link
            href="/upload"
            className="text-sm px-3 py-1.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700"
          >
            + Cargar semana
          </Link>
        </div>
      </header>

      {/* Selector de fecha */}
      <div className="flex items-center justify-between gap-2 bg-white border rounded-xl p-2 shadow-sm">
        <button
          onClick={() => setDate((d) => shiftDateString(d, -1))}
          className="px-3 py-2 rounded-lg hover:bg-gray-100 font-bold"
          aria-label="Día anterior"
        >
          ←
        </button>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="text-sm font-medium border rounded-lg px-2 py-1.5"
          />
          {today && date !== today && (
            <button
              onClick={() => setDate(today)}
              className="text-xs px-2 py-1 rounded bg-gray-100 hover:bg-gray-200"
            >
              Hoy
            </button>
          )}
        </div>

        <button
          onClick={() => setDate((d) => shiftDateString(d, 1))}
          className="px-3 py-2 rounded-lg hover:bg-gray-100 font-bold"
          aria-label="Día siguiente"
        >
          →
        </button>
      </div>

      {/* Resumen rápido */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
          <div className="text-xl font-bold text-emerald-700">{presentCount}</div>
          <div className="text-xs text-emerald-700">Presentes</div>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-xl p-2.5">
          <div className="text-xl font-bold text-red-700">{absentCount}</div>
          <div className="text-xs text-red-700">Faltaron</div>
        </div>
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-2.5">
          <div className="text-xl font-bold text-gray-700">{pendingCount}</div>
          <div className="text-xs text-gray-600">Pendientes</div>
        </div>
      </div>

      {/* Lista de empleados que trabajan */}
      {loading ? (
        <p className="text-center text-sm text-gray-500 py-8">Cargando...</p>
      ) : workShifts.length === 0 ? (
        <div className="text-center py-10 border rounded-xl bg-gray-50 text-sm text-gray-500">
          No hay turnos cargados para el <strong>{date}</strong>.
        </div>
      ) : (
        <div className="space-y-2.5">
          {workShifts.map((shift) => {
            const isPresent = shift.attendanceStatus === "PRESENT";
            const isAbsent = shift.attendanceStatus === "ABSENT";

            const cardBg = isAbsent
              ? "bg-red-50 border-red-300"
              : isPresent
              ? "bg-emerald-50 border-emerald-300"
              : "bg-white border-gray-200";

            return (
              <div
                key={shift.id}
                className={`border rounded-xl p-3.5 shadow-sm transition ${cardBg}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-gray-900 truncate">
                      {shift.employee.fullName}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-600">
                      <span className="font-mono font-medium bg-white/80 border px-1.5 py-0.5 rounded">
                        {shift.startTime} - {shift.endTime ?? "?"}
                      </span>
                      {shift.employee.role && (
                        <span className="truncate">{shift.employee.role}</span>
                      )}
                    </div>
                  </div>

                  {/* Botones de Presente / Ausente */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => updateAttendance(shift, "PRESENT")}
                      className={`w-11 h-11 rounded-xl font-bold text-lg border transition ${
                        isPresent
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-white text-emerald-600 border-emerald-300 hover:bg-emerald-50"
                      }`}
                      title="Marcar presente"
                    >
                      ✓
                    </button>
                    <button
                      onClick={() => updateAttendance(shift, "ABSENT")}
                      className={`w-11 h-11 rounded-xl font-bold text-lg border transition ${
                        isAbsent
                          ? "bg-red-600 text-white border-red-600"
                          : "bg-white text-red-600 border-red-300 hover:bg-red-50"
                      }`}
                      title="Marcar ausente"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* Nota opcional */}
                <div className="mt-2">
                  {editingNoteId === shift.id ? (
                    <div className="flex gap-2">
                      <input
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Ej: avisó que llega 15 min tarde..."
                        className="flex-1 text-xs border rounded-lg px-2 py-1.5 bg-white"
                        autoFocus
                      />
                      <button
                        onClick={() => saveNote(shift.id)}
                        className="text-xs px-3 py-1 rounded-lg bg-gray-800 text-white"
                      >
                        Guardar
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingNoteId(shift.id);
                        setNoteDraft(shift.notes ?? "");
                      }}
                      className="text-xs text-gray-500 hover:text-gray-800"
                    >
                      {shift.notes ? `Nota: ${shift.notes}` : "+ Agregar nota"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sección colapsable de Libres / Licencias */}
      {offDutyShifts.length > 0 && (
        <div className="border rounded-xl bg-gray-50 overflow-hidden">
          <button
            onClick={() => setShowOffDuty((v) => !v)}
            className="w-full px-4 py-3 text-left text-sm font-medium text-gray-600 flex justify-between items-center"
          >
            <span>Libres y licencias ({offDutyShifts.length})</span>
            <span>{showOffDuty ? "▲" : "▼"}</span>
          </button>
          {showOffDuty && (
            <div className="divide-y border-t bg-white">
              {offDutyShifts.map((s) => (
                <div
                  key={s.id}
                  className="px-4 py-2.5 flex justify-between items-center text-sm"
                >
                  <span className="text-gray-700">{s.employee.fullName}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                    {s.type !== "WORK" ? LEAVE_LABELS[s.type] : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}