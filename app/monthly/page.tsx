"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";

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
  return new Date().toLocaleDateString("en-CA").slice(0, 7); // YYYY-MM
}

function shiftMonth(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split("-").map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

export default function MonthlyReportPage() {
  const [month, setMonth] = useState<string>("");
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [onlyAbsences, setOnlyAbsences] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
     setMonth(getCurrentMonth());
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
      "\uFEFF" + // BOM para que Excel lea bien las tildes
      [header.join(";"), ...rows.map((r) => r.join(";"))].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `asistencia-${month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="max-w-4xl mx-auto p-4 pb-20 space-y-5">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Seguimiento mensual</h1>
          <Link href="/" className="text-xs text-blue-600 hover:underline">
            ← Volver a asistencia diaria
          </Link>
        </div>

        <button
          onClick={handleExportCsv}
          disabled={!report || report.employees.length === 0}
          className="text-sm px-3 py-1.5 rounded-lg border bg-white hover:bg-gray-50 disabled:opacity-40 font-medium"
        >
          Exportar CSV
        </button>
      </header>

      {/* Selector de mes */}
      <div className="flex items-center justify-between bg-white border rounded-xl p-2 shadow-sm">
        <button
          onClick={() => setMonth((m) => shiftMonth(m, -1))}
          className="px-3 py-2 rounded-lg hover:bg-gray-100 font-bold"
          aria-label="Mes anterior"
        >
          ←
        </button>
        <input
          type="month"
          value={month}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
          className="text-sm font-medium border rounded-lg px-2 py-1.5"
        />
        <button
          onClick={() => setMonth((m) => shiftMonth(m, 1))}
          className="px-3 py-2 rounded-lg hover:bg-gray-100 font-bold"
          aria-label="Mes siguiente"
        >
          →
        </button>
      </div>

      {/* Tarjetas de resumen global */}
      {report && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
            <div className="text-xl font-bold text-blue-700">
              {report.summary.globalAttendanceRate !== null
                ? `${report.summary.globalAttendanceRate}%`
                : "-"}
            </div>
            <div className="text-xs text-blue-700">Presentismo</div>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <div className="text-xl font-bold text-emerald-700">
              {report.summary.present}
            </div>
            <div className="text-xs text-emerald-700">Presentes</div>
          </div>
          <div className="bg-red-50 border border-red-200 rounded-xl p-3">
            <div className="text-xl font-bold text-red-700">
              {report.summary.absent}
            </div>
            <div className="text-xs text-red-700">Faltas</div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
            <div className="text-xl font-bold text-amber-700">
              {report.summary.leaves}
            </div>
            <div className="text-xs text-amber-700">Licencias</div>
          </div>
        </div>
      )}

      {/* Buscador y filtro */}
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar empleado..."
          className="flex-1 text-sm border rounded-xl px-3 py-2 bg-white"
        />
        <button
          onClick={() => setOnlyAbsences((v) => !v)}
          className={`text-sm px-4 py-2 rounded-xl border font-medium transition ${
            onlyAbsences
              ? "bg-red-600 text-white border-red-600"
              : "bg-white text-gray-700 hover:bg-gray-50"
          }`}
        >
          Solo con faltas
        </button>
      </div>

      {/* Listado de empleados */}
      {loading ? (
        <p className="text-center text-sm text-gray-500 py-8">Cargando...</p>
      ) : filteredEmployees.length === 0 ? (
        <div className="text-center py-10 border rounded-xl bg-gray-50 text-sm text-gray-500">
          No hay registros para mostrar en <strong>{month}</strong>.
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
                className="border rounded-xl bg-white shadow-sm overflow-hidden"
              >
                <button
                  onClick={() =>
                    setExpandedId(isExpanded ? null : emp.employeeId)
                  }
                  className="w-full p-3.5 text-left flex items-center justify-between gap-3 hover:bg-gray-50"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-gray-900 truncate">
                      {emp.fullName}
                    </div>
                    <div className="text-xs text-gray-500">
                      {emp.role ?? "Sin rol"} · {emp.workDays} turnos
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 text-xs font-medium">
                    <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700">
                      ✓ {emp.present}
                    </span>
                    <span
                      className={`px-2 py-1 rounded-lg ${
                        emp.absent > 0
                          ? "bg-red-100 text-red-700 font-bold"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      ✕ {emp.absent}
                    </span>
                    {emp.leaves > 0 && (
                      <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-700">
                        Lic: {emp.leaves}
                      </span>
                    )}
                    <span className="w-11 text-right font-mono text-gray-700">
                      {emp.attendanceRate !== null
                        ? `${emp.attendanceRate}%`
                        : "-"}
                    </span>
                  </div>
                </button>

                {/* Detalle desplegable de faltas y licencias */}
                {isExpanded && (
                  <div className="border-t bg-gray-50 px-4 py-3 text-xs space-y-3">
                    {!hasDetails ? (
                      <p className="text-gray-500">
                        Sin faltas ni licencias registradas este mes.
                      </p>
                    ) : (
                      <>
                        {emp.absencesDetail.length > 0 && (
                          <div>
                            <div className="font-semibold text-red-700 mb-1">
                              Faltas ({emp.absencesDetail.length})
                            </div>
                            <ul className="space-y-1">
                              {emp.absencesDetail.map((a) => (
                                <li
                                  key={a.date}
                                  className="flex flex-wrap gap-2 text-gray-700"
                                >
                                  <span className="font-mono font-medium">
                                    {a.date}
                                  </span>
                                  <span className="text-gray-500">
                                    ({a.startTime} - {a.endTime ?? "?"})
                                  </span>
                                  {a.notes && (
                                    <span className="italic text-gray-600">
                                      — {a.notes}
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {emp.leavesDetail.length > 0 && (
                          <div>
                            <div className="font-semibold text-amber-700 mb-1">
                              Licencias ({emp.leavesDetail.length})
                            </div>
                            <ul className="space-y-1">
                              {emp.leavesDetail.map((l) => (
                                <li
                                  key={l.date}
                                  className="flex flex-wrap gap-2 text-gray-700"
                                >
                                  <span className="font-mono font-medium">
                                    {l.date}
                                  </span>
                                  <span>
                                    {LEAVE_LABELS[l.type] ?? l.type}
                                  </span>
                                  {l.notes && (
                                    <span className="italic text-gray-600">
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