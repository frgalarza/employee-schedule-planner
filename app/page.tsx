"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Sun,
  Sunset,
  Moon,
  MessageSquarePlus,
  MessageSquareText,
  LogOut,
  Calendar,
} from "lucide-react";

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

type WaveKey = "MORNING" | "AFTERNOON" | "NIGHT";

const WAVE_META: Record<
  WaveKey,
  { label: string; range: string; icon: typeof Sun }
> = {
  MORNING: { label: "Turno Mañana", range: "06:00 – 13:59", icon: Sun },
  AFTERNOON: { label: "Turno Tarde", range: "14:00 – 21:59", icon: Sunset },
  NIGHT: { label: "Turno Noche", range: "22:00+", icon: Moon },
};

const LEAVE_LABELS: Record<Exclude<ShiftType, "WORK">, string> = {
  FREE: "Libre",
  STUDY_LEAVE: "Lic. por estudio",
  OTHER_LEAVE: "Otras licencias",
  CASUAL_DAY: "Casual Day",
};

function getLocalToday(): string {
  return new Date().toLocaleDateString("en-CA");
}

function shiftDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  return dt.toLocaleDateString("en-CA");
}

function formatReadableDate(dateStr: string): string {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const formatted = new Intl.DateTimeFormat("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(dt);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function getWave(startTime: string | null): WaveKey {
  if (!startTime) return "MORNING";
  const hour = parseInt(startTime.split(":")[0], 10);
  if (hour >= 6 && hour < 14) return "MORNING";
  if (hour >= 14 && hour < 22) return "AFTERNOON";
  return "NIGHT";
}

export default function DailyAttendancePage() {
  const router = useRouter();
  const [today, setToday] = useState<string>("");
  const [date, setDate] = useState<string>("");
  const [shifts, setShifts] = useState<DailyShift[]>([]);
  const [loading, setLoading] = useState(true);
  const [showOffDuty, setShowOffDuty] = useState(false);
  const [collapsedWaves, setCollapsedWaves] = useState<Record<WaveKey, boolean>>({
    MORNING: false,
    AFTERNOON: false,
    NIGHT: false,
  });
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  useEffect(() => {
    const localToday = getLocalToday();
    setToday(localToday);
    setDate(localToday);
  }, []);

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
    if (!date) return;
    fetchShifts(date);
  }, [date, fetchShifts]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const updateAttendance = async (
    shift: DailyShift,
    nextStatus: AttendanceStatus
  ) => {
    const finalStatus: AttendanceStatus =
      shift.attendanceStatus === nextStatus ? "PENDING" : nextStatus;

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

  const toggleWave = (wave: WaveKey) => {
    setCollapsedWaves((prev) => ({ ...prev, [wave]: !prev[wave] }));
  };

  const workShifts = shifts.filter((s) => s.type === "WORK");
  const offDutyShifts = shifts.filter((s) => s.type !== "WORK");

  const totalWork = workShifts.length;
  const presentCount = workShifts.filter(
    (s) => s.attendanceStatus === "PRESENT"
  ).length;
  const absentCount = workShifts.filter(
    (s) => s.attendanceStatus === "ABSENT"
  ).length;
  const pendingCount = totalWork - presentCount - absentCount;

  const presentPct = totalWork > 0 ? (presentCount / totalWork) * 100 : 0;
  const absentPct = totalWork > 0 ? (absentCount / totalWork) * 100 : 0;

  const waves: { key: WaveKey; items: DailyShift[] }[] = (
    ["MORNING", "AFTERNOON", "NIGHT"] as WaveKey[]
  )
    .map((key) => ({
      key,
      items: workShifts.filter((s) => getWave(s.startTime) === key),
    }))
    .filter((w) => w.items.length > 0);

  return (
    <main className="max-w-2xl mx-auto px-4 pt-5 pb-28 space-y-5">
      {/* Top Bar */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-(--peya-pink) flex items-center justify-center text-white font-bold text-sm tracking-tight shadow-sm">
            P
          </div>
          <div>
            <h1 className="text-[18px] font-bold tracking-[-0.02em] leading-tight">
              Cobertura diaria
            </h1>
            <p className="text-[12px] text-(--ink-tertiary)">
              Pase de lista por turno
            </p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          className="w-10 h-10 rounded-xl flex items-center justify-center text-(--ink-tertiary) hover:text-(--ink-obsidian) hover:bg-(--surface-hover) transition-colors active:scale-[0.96]"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      {/* Selector de fecha compacto */}
      <section className="bg-(--surface-card) rounded-2xl p-1.5 shadow-card flex items-center justify-between gap-1">
        <button
          onClick={() => date && setDate((d) => shiftDateString(d, -1))}
          aria-label="Día anterior"
          className="w-11 h-11 rounded-xl flex items-center justify-center text-(--ink-secondary) hover:bg-(--surface-hover) transition-[background-color,transform] duration-150 active:scale-[0.96]"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <label className="relative flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-(--surface-hover) cursor-pointer transition-colors">
            <Calendar className="w-4 h-4 text-(--peya-pink) shrink-0" />
            <span className="text-[15px] font-semibold tracking-[-0.01em] tabular-nums">
              {date ? formatReadableDate(date) : "Cargando..."}
            </span>
            <input
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="absolute inset-0 opacity-0 cursor-pointer"
              aria-label="Seleccionar fecha"
            />
          </label>

          {today && date !== today && (
            <button
              onClick={() => setDate(today)}
              className="text-[12px] font-semibold px-2.5 py-1 rounded-lg bg-(--peya-pink-soft) text-(--peya-pink) hover:bg-(--peya-pink) hover:text-white transition-colors active:scale-[0.97]"
            >
              Hoy
            </button>
          )}
        </div>

        <button
          onClick={() => date && setDate((d) => shiftDateString(d, 1))}
          aria-label="Día siguiente"
          className="w-11 h-11 rounded-xl flex items-center justify-center text-(--ink-secondary) hover:bg-(--surface-hover) transition-[background-color,transform] duration-150 active:scale-[0.96]"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </section>

      {/* Foco principal: Indicador de Cobertura en vivo */}
      <section className="bg-(--surface-card) rounded-2xl p-4 shadow-card space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-(--ink-tertiary)">
              En piso hoy
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums">
              <span className="text-[30px] font-bold tracking-[-0.03em] leading-none text-(--ink-obsidian)">
                {presentCount}
              </span>
              <span className="text-[15px] font-medium text-(--ink-tertiary)">
                / {totalWork} citados
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[12px] font-medium tabular-nums">
            <span className="flex items-center gap-1.5 text-(--status-absent)">
              <span className="w-2 h-2 rounded-full bg-(--status-absent)" />
              {absentCount} {absentCount === 1 ? "falta" : "faltas"}
            </span>
            <span className="flex items-center gap-1.5 text-(--ink-tertiary)">
              <span className="w-2 h-2 rounded-full bg-(--ink-muted)" />
              {pendingCount} pend.
            </span>
          </div>
        </div>

        {/* Barra segmentada */}
        <div className="h-2.5 w-full rounded-full bg-(--surface-inset) overflow-hidden flex">
          <div
            style={{ width: `${presentPct}%` }}
            className="h-full bg-(--status-present) transition-[width] duration-300 ease-out"
          />
          <div
            style={{ width: `${absentPct}%` }}
            className="h-full bg-(--status-absent) transition-[width] duration-300 ease-out"
          />
        </div>
      </section>

      {/* Olas de turno */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-20 rounded-2xl bg-(--surface-card) shadow-card animate-pulse"
            />
          ))}
        </div>
      ) : workShifts.length === 0 ? (
        <div className="bg-(--surface-card) rounded-2xl p-8 shadow-card text-center space-y-1.5">
          <p className="text-[15px] font-semibold text-(--ink-obsidian)">
            Sin turnos cargados
          </p>
          <p className="text-[13px] text-(--ink-tertiary)">
            No hay personal citado para el{" "}
            <span className="font-mono tabular-nums">{date}</span>.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {waves.map(({ key, items }) => {
            const meta = WAVE_META[key];
            const WaveIcon = meta.icon;
            const isCollapsed = collapsedWaves[key];
            const wavePresent = items.filter(
              (s) => s.attendanceStatus === "PRESENT"
            ).length;

            return (
              <section key={key} className="space-y-2.5">
                {/* Encabezado de ola */}
                <button
                  onClick={() => toggleWave(key)}
                  className="w-full flex items-center justify-between px-1 py-1 text-left group"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                        key === "NIGHT"
                          ? "bg-(--peya-plum-soft) text-(--peya-plum)"
                          : "bg-(--surface-inset) text-(--ink-secondary)"
                      }`}
                    >
                      <WaveIcon className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-[13px] font-bold tracking-[-0.01em] text-(--ink-obsidian)">
                      {meta.label}
                    </span>
                    <span className="text-[11px] font-mono text-(--ink-tertiary) tabular-nums">
                      {meta.range}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-[12px] font-semibold text-(--ink-tertiary) tabular-nums">
                    <span>
                      {wavePresent}/{items.length}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${
                        isCollapsed ? "-rotate-90" : ""
                      }`}
                    />
                  </div>
                </button>

                {/* Tarjetas de empleados */}
                {!isCollapsed && (
                  <div className="space-y-2">
                    {items.map((shift) => {
                      const isPresent = shift.attendanceStatus === "PRESENT";
                      const isAbsent = shift.attendanceStatus === "ABSENT";

                      const cardStyle = isAbsent
                        ? "bg-(--status-absent-soft) ring-1 ring-(--status-absent)/25"
                        : isPresent
                        ? "bg-(--status-present-soft)/70 ring-1 ring-(--status-present)/25"
                        : "bg-(--surface-card) shadow-card";

                      return (
                        <div
                          key={shift.id}
                          className={`rounded-2xl p-3.5 transition-[background-color,box-shadow] duration-150 ${cardStyle}`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="text-[15px] font-semibold tracking-[-0.01em] text-(--ink-obsidian) truncate">
                                {shift.employee.fullName}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                                <span className="font-mono font-medium tabular-nums px-2 py-0.5 rounded-md bg-(--surface-card)/90 text-(--ink-secondary) ring-1 ring-(--border-subtle)">
                                  {shift.startTime} – {shift.endTime ?? "?"}
                                </span>
                                {shift.employee.role && (
                                  <span className="px-2 py-0.5 rounded-md bg-(--peya-plum-soft) text-(--peya-plum) font-medium truncate max-w-[160px]">
                                    {shift.employee.role}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Botones táctiles 44x44 */}
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                onClick={() =>
                                  updateAttendance(shift, "PRESENT")
                                }
                                aria-label={`Marcar presente a ${shift.employee.fullName}`}
                                className={`w-11 h-11 rounded-xl flex items-center justify-center transition-[transform,background-color,color,box-shadow] duration-150 active:scale-[0.95] ${
                                  isPresent
                                    ? "bg-(--status-present) text-white shadow-sm"
                                    : "bg-(--surface-card) text-(--status-present) ring-1 ring-(--status-present)/30 hover:bg-(--status-present-soft)"
                                }`}
                              >
                                <Check className="w-5 h-5" strokeWidth={2.6} />
                              </button>

                              <button
                                onClick={() =>
                                  updateAttendance(shift, "ABSENT")
                                }
                                aria-label={`Marcar ausente a ${shift.employee.fullName}`}
                                className={`w-11 h-11 rounded-xl flex items-center justify-center transition-[transform,background-color,color,box-shadow] duration-150 active:scale-[0.95] ${
                                  isAbsent
                                    ? "bg-(--status-absent) text-white shadow-sm"
                                    : "bg-(--surface-card) text-(--status-absent) ring-1 ring-(--status-absent)/30 hover:bg-(--status-absent-soft)"
                                }`}
                              >
                                <X className="w-5 h-5" strokeWidth={2.6} />
                              </button>
                            </div>
                          </div>

                          {/* Nota inline */}
                          <div className="mt-2.5 pt-2 border-t border-(--border-subtle)">
                            {editingNoteId === shift.id ? (
                              <div className="flex gap-2">
                                <input
                                  value={noteDraft}
                                  onChange={(e) => setNoteDraft(e.target.value)}
                                  onKeyDown={(e) =>
                                    e.key === "Enter" && saveNote(shift.id)
                                  }
                                  placeholder="Ej: avisó que llega 15 min tarde..."
                                  className="flex-1 text-[13px] rounded-xl px-3 py-1.5 bg-(--surface-card) ring-1 ring-(--border-strong) focus:outline-none focus:ring-2 focus:ring-(--peya-pink)"
                                  autoFocus
                                />
                                <button
                                  onClick={() => saveNote(shift.id)}
                                  className="text-[12px] font-semibold px-3.5 py-1.5 rounded-xl bg-(--ink-obsidian) text-white active:scale-[0.97]"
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
                                className="flex items-center gap-1.5 text-[12px] text-(--ink-tertiary) hover:text-(--ink-obsidian) transition-colors"
                              >
                                {shift.notes ? (
                                  <>
                                    <MessageSquareText className="w-3.5 h-3.5 text-(--peya-pink) shrink-0" />
                                    <span className="text-(--ink-secondary) font-medium text-left">
                                      {shift.notes}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
                                    <span>Agregar nota</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Sección colapsable de Libres / Licencias */}
      {offDutyShifts.length > 0 && (
        <section className="bg-(--surface-card) rounded-2xl shadow-card overflow-hidden">
          <button
            onClick={() => setShowOffDuty((v) => !v)}
            className="w-full px-4 py-3.5 text-left flex justify-between items-center hover:bg-(--surface-hover) transition-colors"
          >
            <span className="text-[13px] font-semibold text-(--ink-secondary)">
              Libres y licencias ({offDutyShifts.length})
            </span>
            <ChevronDown
              className={`w-4 h-4 text-(--ink-tertiary) transition-transform duration-200 ${
                showOffDuty ? "rotate-180" : ""
              }`}
            />
          </button>

          {showOffDuty && (
            <div className="divide-y divide-(--border-subtle) border-t border-(--border-subtle)">
              {offDutyShifts.map((s) => (
                <div
                  key={s.id}
                  className="px-4 py-2.5 flex justify-between items-center gap-3 text-[13px]"
                >
                  <span className="text-(--ink-secondary) font-medium truncate">
                    {s.employee.fullName}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${
                      s.type === "FREE"
                        ? "bg-(--surface-inset) text-(--ink-tertiary)"
                        : "bg-(--status-leave-soft) text-(--status-leave)"
                    }`}
                  >
                    {s.type !== "WORK" ? LEAVE_LABELS[s.type] : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}