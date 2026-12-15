"use client";

import { useEffect, useState, useCallback } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Download,
  Search,
  Calendar,
  AlertCircle,
  Check,
  X,
  FileText,
} from "lucide-react";

interface AbsenceDetail {
  date: string;
  startTime: string | null;
  endTime: string | null;
  notes: string | null;
}

interface LeaveDetail {
  date: string;
  type: string;
  notes: string | null;
}

interface EmployeeStats {
  employeeId: string;
  fullName: string;
  role: string | null;
  workDays: number;
  present: number;
  absent: number;
  pending: number;
  freeDays: number;
  leaves: number;
  attendanceRate: number | null;
  absencesDetail: AbsenceDetail[];
  leavesDetail: LeaveDetail[];
}

interface MonthlyReport {
  month: string;
  summary: {
    present: number;
    absent: number;
    pending: number;
    leaves: number;
    globalAttendanceRate: number | null;
    employeesCount: number;
  };
  employees: EmployeeStats[];
}

const LEAVE_LABELS: Record<string, string> = {
  STUDY_LEAVE: "Lic. por estudio",
  OTHER_LEAVE: "Otras licencias",
  CASUAL_DAY: "Casual Day",
};

function getCurrentMonth(): string {
  return new Date().toLocaleDateString("en-CA").slice(0, 7);
}

function shiftMonth(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split("-").map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

function formatReadableMonth(monthStr: string): string {
  if (!monthStr) return "";
  const [y, m] = monthStr.split("-").map(Number);
  const dt = new Date(y, m - 1, 1);
  const formatted = new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric",
  }).format(dt);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export default function MonthlyReportPage() {
  const [month, setMonth] = useState<string>("");
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [onlyAbsences, setOnlyAbsences] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    setMonth(getCurrentMonth());
  }, []);

  const fetchReport = useCallback(async (targetMonth: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/monthly?month=${targetMonth}`);
      const data = (await res.json()) as MonthlyReport;
      setReport(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!month) return;
    fetchReport(month);
  }, [month, fetchReport]);

  const filteredEmployees = (report?.employees ?? []).filter((e) => {
    const matchesSearch = e.fullName
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const matchesFilter = onlyAbsences ? e.absent > 0 : true;
    return matchesSearch && matchesFilter;
  });

  const handleExportCsv = () => {
    if (!report) return;
    const header = [
      "Empleado",
      "Rol",
      "Turnos",
      "Presentes",
      "Faltas",
      "Pendientes",
      "Licencias",
      "Presentismo (%)",
      "Fechas de faltas",
    ];

    const rows = report.employees.map((e) => [
      `"${e.fullName}"`,
      `"${e.role ?? ""}"`,
      e.workDays,
      e.present,
      e.absent,
      e.pending,
      e.leaves,
      e.attendanceRate !== null ? `${e.attendanceRate}%` : "-",
      `"${e.absencesDetail.map((a) => a.date).join(", ")}"`,
    ]);

    const csv =
      "\uFEFF" +
      [header.join(";"), ...rows.map((r) => r.join(";"))].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `asistencia-${month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const totalShifts =
    (report?.summary.present ?? 0) +
    (report?.summary.absent ?? 0) +
    (report?.summary.pending ?? 0);
  const presentPct =
    totalShifts > 0 ? ((report?.summary.present ?? 0) / totalShifts) * 100 : 0;
  const absentPct =
    totalShifts > 0 ? ((report?.summary.absent ?? 0) / totalShifts) * 100 : 0;

  return (
    <main className="max-w-2xl mx-auto px-4 pt-5 pb-28 space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[18px] font-bold tracking-[-0.02em] leading-tight">
            Seguimiento mensual
          </h1>
          <p className="text-[12px] text-(--ink-tertiary)">
            Presentismo, faltas y licencias del equipo
          </p>
        </div>

        <button
          onClick={handleExportCsv}
          disabled={!report || report.employees.length === 0}
          className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-(--surface-card) shadow-card text-[13px] font-semibold text-(--ink-obsidian) hover:bg-(--surface-hover) disabled:opacity-40 transition-[background-color,transform] duration-150 active:scale-[0.97]"
        >
          <Download className="w-4 h-4 text-(--peya-pink)" />
          <span>CSV</span>
        </button>
      </header>

      {/* Selector de mes */}
      <section className="bg-(--surface-card) rounded-2xl p-1.5 shadow-card flex items-center justify-between gap-1">
        <button
          onClick={() => month && setMonth((m) => shiftMonth(m, -1))}
          aria-label="Mes anterior"
          className="w-11 h-11 rounded-xl flex items-center justify-center text-(--ink-secondary) hover:bg-(--surface-hover) transition-[background-color,transform] duration-150 active:scale-[0.96]"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <label className="relative flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-(--surface-hover) cursor-pointer transition-colors">
          <Calendar className="w-4 h-4 text-(--peya-pink) shrink-0" />
          <span className="text-[15px] font-semibold tracking-[-0.01em]">
            {month ? formatReadableMonth(month) : "Cargando..."}
          </span>
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="absolute inset-0 opacity-0 cursor-pointer"
            aria-label="Seleccionar mes"
          />
        </label>

        <button
          onClick={() => month && setMonth((m) => shiftMonth(m, 1))}
          aria-label="Mes siguiente"
          className="w-11 h-11 rounded-xl flex items-center justify-center text-(--ink-secondary) hover:bg-(--surface-hover) transition-[background-color,transform] duration-150 active:scale-[0.96]"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </section>

      {/* Foco principal: Presentismo global */}
      {report && (
        <section className="bg-(--surface-card) rounded-2xl p-4 shadow-card space-y-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-(--ink-tertiary)">
                Presentismo global
              </span>
              <div className="flex items-baseline gap-2 mt-0.5 tabular-nums">
                <span className="text-[32px] font-bold tracking-[-0.03em] leading-none text-(--ink-obsidian)">
                  {report.summary.globalAttendanceRate !== null
                    ? `${report.summary.globalAttendanceRate}%`
                    : "—"}
                </span>
                <span className="text-[13px] font-medium text-(--ink-tertiary)">
                  {report.summary.employeesCount} empleados
                </span>
              </div>
            </div>

            {report.summary.leaves > 0 && (
              <span className="inline-flex items-center gap-1 text-[12px] font-semibold px-2.5 py-1 rounded-full bg-(--status-leave-soft) text-(--status-leave) tabular-nums">
                <FileText className="w-3.5 h-3.5" />
                {report.summary.leaves} lic.
              </span>
            )}
          </div>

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

          <div className="flex items-center justify-between text-[12px] font-medium tabular-nums pt-0.5">
            <span className="flex items-center gap-1.5 text-(--status-present)">
              <span className="w-2 h-2 rounded-full bg-(--status-present)" />
              {report.summary.present} presentes
            </span>
            <span className="flex items-center gap-1.5 text-(--status-absent)">
              <span className="w-2 h-2 rounded-full bg-(--status-absent)" />
              {report.summary.absent} faltas
            </span>
            <span className="flex items-center gap-1.5 text-(--ink-tertiary)">
              <span className="w-2 h-2 rounded-full bg-(--ink-muted)" />
              {report.summary.pending} pend.
            </span>
          </div>
        </section>
      )}

      {/* Buscador y filtro */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-(--ink-tertiary) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar empleado..."
            className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-(--surface-inset) text-[14px] text-(--ink-obsidian) placeholder:text-(--ink-tertiary) focus:bg-(--surface-card) focus:outline-none focus:ring-2 focus:ring-(--peya-pink) transition-colors"
          />
        </div>

        <button
          onClick={() => setOnlyAbsences((v) => !v)}
          className={`h-11 px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 transition-[background-color,color,transform] duration-150 active:scale-[0.97] ${
            onlyAbsences
              ? "bg-(--status-absent) text-white shadow-sm"
              : "bg-(--surface-card) shadow-card text-(--ink-secondary) hover:bg-(--surface-hover)"
          }`}
        >
          <AlertCircle className="w-4 h-4" />
          <span>Con faltas</span>
        </button>
      </div>

      {/* Listado */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-18 rounded-2xl bg-(--surface-card) shadow-card animate-pulse"
            />
          ))}
        </div>
      ) : filteredEmployees.length === 0 ? (
        <div className="bg-(--surface-card) rounded-2xl p-8 shadow-card text-center space-y-1">
          <p className="text-[15px] font-semibold text-(--ink-obsidian)">
            Sin registros para mostrar
          </p>
          <p className="text-[13px] text-(--ink-tertiary)">
            Probá cambiando de mes o limpiando el filtro.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredEmployees.map((emp) => {
            const isExpanded = expandedId === emp.employeeId;
            const hasDetails =
              emp.absencesDetail.length > 0 || emp.leavesDetail.length > 0;

            return (
              <div
                key={emp.employeeId}
                className="bg-(--surface-card) rounded-2xl shadow-card overflow-hidden"
              >
                <button
                  onClick={() =>
                    setExpandedId(isExpanded ? null : emp.employeeId)
                  }
                  className="w-full p-3.5 text-left flex items-center justify-between gap-3 hover:bg-(--surface-hover)/60 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-[15px] font-semibold tracking-[-0.01em] text-(--ink-obsidian) truncate">
                      {emp.fullName}
                    </div>
                    <div className="flex items-center gap-1.5 text-[12px] text-(--ink-tertiary)">
                      {emp.role && (
                        <span className="px-2 py-0.5 rounded-md bg-(--peya-plum-soft) text-(--peya-plum) font-medium truncate max-w-[140px]">
                          {emp.role}
                        </span>
                      )}
                      <span className="tabular-nums">
                        {emp.workDays} turnos
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="inline-flex items-center gap-0.5 text-[12px] font-semibold px-2 py-1 rounded-lg bg-(--status-present-soft) text-(--status-present)">
                      <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                      {emp.present}
                    </span>

                    <span
                      className={`inline-flex items-center gap-0.5 text-[12px] font-semibold px-2 py-1 rounded-lg ${
                        emp.absent > 0
                          ? "bg-(--status-absent-soft) text-(--status-absent)"
                          : "bg-(--surface-inset) text-(--ink-tertiary)"
                      }`}
                    >
                      <X className="w-3.5 h-3.5" strokeWidth={2.5} />
                      {emp.absent}
                    </span>

                    <span className="w-10 text-right font-mono text-[13px] font-semibold text-(--ink-obsidian)">
                      {emp.attendanceRate !== null
                        ? `${emp.attendanceRate}%`
                        : "—"}
                    </span>

                    <ChevronDown
                      className={`w-4 h-4 text-(--ink-tertiary) transition-transform duration-200 ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-(--border-subtle) bg-(--floor-canvas)/70 px-4 py-3 text-[12px] space-y-3">
                    {!hasDetails ? (
                      <p className="text-(--ink-tertiary)">
                        Sin faltas ni licencias registradas este mes.
                      </p>
                    ) : (
                      <>
                        {emp.absencesDetail.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="font-semibold text-(--status-absent)">
                              Faltas ({emp.absencesDetail.length})
                            </div>
                            <ul className="space-y-1.5">
                              {emp.absencesDetail.map((a) => (
                                <li
                                  key={a.date}
                                  className="flex flex-wrap items-center gap-2 text-(--ink-secondary)"
                                >
                                  <span className="font-mono font-semibold tabular-nums px-2 py-0.5 rounded bg-(--surface-card) ring-1 ring-(--border-subtle)">
                                    {a.date}
                                  </span>
                                  <span className="font-mono tabular-nums text-(--ink-tertiary)">
                                    {a.startTime} – {a.endTime ?? "?"}
                                  </span>
                                  {a.notes && (
                                    <span className="italic text-(--ink-secondary)">
                                      — {a.notes}
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {emp.leavesDetail.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="font-semibold text-(--status-leave)">
                              Licencias ({emp.leavesDetail.length})
                            </div>
                            <ul className="space-y-1.5">
                              {emp.leavesDetail.map((l) => (
                                <li
                                  key={l.date}
                                  className="flex flex-wrap items-center gap-2 text-(--ink-secondary)"
                                >
                                  <span className="font-mono font-semibold tabular-nums px-2 py-0.5 rounded bg-(--surface-card) ring-1 ring-(--border-subtle)">
                                    {l.date}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-(--status-leave-soft) text-(--status-leave) font-medium">
                                    {LEAVE_LABELS[l.type] ?? l.type}
                                  </span>
                                  {l.notes && (
                                    <span className="italic text-(--ink-secondary)">
                                      — {l.notes}
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}