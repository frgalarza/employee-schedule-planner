"use client";

import { useState } from "react";
import { normalizeName } from "@/lib/normalize";
import type { ParsedEmployee, ParsedScheduleResponse } from "@/types/schedule";

const SHIFT_LABELS: Record<string, string> = {
  FREE: "LIBRE",
  STUDY_LEAVE: "Estudio",
  OTHER_LEAVE: "Licencia",
  CASUAL_DAY: "Casual Day",
};

export default function UploadSchedulePage() {
  const [files, setFiles] = useState<File[]>([]);
  const [employees, setEmployees] = useState<ParsedEmployee[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    setFiles(Array.from(e.target.files));
    setErrorMsg(null);
    setStatusMsg(null);
  };

  const handleParseImages = async () => {
    if (files.length === 0) return;
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(`Procesando ${files.length} imagen(es) con IA...`);

    try {
      const results: ParsedScheduleResponse[] = [];

        for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setStatusMsg(`Procesando imagen ${i + 1} de ${files.length} con IA...`);

        const formData = new FormData();
        formData.append("image", file);

        const res = await fetch("/api/parse-schedule", {
            method: "POST",
            body: formData,
        });

        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || `Error procesando ${file.name}`);
        }

        results.push((await res.json()) as ParsedScheduleResponse);
        }

      // Unificar empleados evitando duplicados si dos capturas se solapan
      const mergedMap = new Map<string, ParsedEmployee>();
      for (const result of results) {
        for (const emp of result.employees) {
          const key = normalizeName(emp.fullName);
          const existing = mergedMap.get(key);
          if (!existing) {
            mergedMap.set(key, emp);
          } else {
            mergedMap.set(key, {
              ...existing,
              role: existing.role ?? emp.role,
              shifts: emp.shifts.length >= existing.shifts.length ? emp.shifts : existing.shifts,
            });
          }
        }
      }

      const mergedList = Array.from(mergedMap.values());
      setEmployees(mergedList);
      setStatusMsg(`Se extrajeron ${mergedList.length} empleados. Revisá los datos antes de guardar.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error inesperado");
      setStatusMsg(null);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (employees.length === 0) return;
    setSaving(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/schedules/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employees }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al guardar");

      setStatusMsg(
        `Guardado con éxito: ${data.employeesCount} empleados y ${data.shiftsCount} turnos actualizados.`
      );
      setEmployees([]);
      setFiles([]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveEmployee = (index: number) => {
    setEmployees((prev) => prev.filter((_, i) => i !== index));
  };

  const handleFieldChange = (
    index: number,
    field: "fullName" | "role",
    value: string
  ) => {
    setEmployees((prev) =>
      prev.map((emp, i) =>
        i === index ? { ...emp, [field]: value || null } : emp
      )
    );
  };

  // Extraer las fechas únicas ordenadas para armar las columnas de la tabla
  const dates = Array.from(
    new Set(employees.flatMap((e) => e.shifts.map((s) => s.date)))
  ).sort();

  return (
    <main className="max-w-7xl mx-auto p-4 md:p-8 space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Cargar horarios semanales</h1>
        <p className="text-sm text-gray-500">
          Subí las capturas de la semana (podés seleccionar varias a la vez).
        </p>
      </div>

      {/* Selector de imágenes */}
      <div className="border rounded-xl p-5 bg-white shadow-sm flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileChange}
          className="text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
        />
        <button
          onClick={handleParseImages}
          disabled={files.length === 0 || loading}
          className="px-5 py-2 rounded-lg bg-blue-600 text-white font-medium disabled:opacity-50 hover:bg-blue-700 transition"
        >
          {loading ? "Analizando..." : `Procesar (${files.length})`}
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-blue-50 text-blue-800 text-sm">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">
          {errorMsg}
        </div>
      )}

      {/* Tabla de previsualización */}
      {employees.length > 0 && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold">
              Previsualización ({employees.length} empleados)
            </h2>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 disabled:opacity-50 transition"
            >
              {saving ? "Guardando..." : "Confirmar y guardar semana"}
            </button>
          </div>

          <div className="overflow-x-auto border rounded-xl bg-white shadow-sm">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 border-b text-xs uppercase text-gray-600">
                <tr>
                  <th className="p-3">Empleado</th>
                  <th className="p-3">Rol</th>
                  {dates.map((d) => (
                    <th key={d} className="p-3 whitespace-nowrap">
                      {d}
                    </th>
                  ))}
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {employees.map((emp, idx) => {
                  const shiftByDate = new Map(
                    emp.shifts.map((s) => [s.date, s])
                  );
                  return (
                    <tr key={idx} className="hover:bg-gray-50">
                      <td className="p-2">
                        <input
                          value={emp.fullName}
                          onChange={(e) =>
                            handleFieldChange(idx, "fullName", e.target.value)
                          }
                          className="border rounded px-2 py-1 w-48 text-sm"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          value={emp.role ?? ""}
                          placeholder="Sin rol"
                          onChange={(e) =>
                            handleFieldChange(idx, "role", e.target.value)
                          }
                          className="border rounded px-2 py-1 w-32 text-xs text-gray-600"
                        />
                      </td>
                      {dates.map((d) => {
                        const s = shiftByDate.get(d);
                        if (!s) {
                          return (
                            <td key={d} className="p-2 text-gray-300">
                              -
                            </td>
                          );
                        }
                        return (
                          <td key={d} className="p-2 whitespace-nowrap">
                            {s.type === "WORK" ? (
                              <span className="font-mono text-xs bg-blue-50 text-blue-800 px-2 py-1 rounded">
                                {s.startTime} - {s.endTime ?? "?"}
                              </span>
                            ) : (
                              <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
                                {SHIFT_LABELS[s.type] ?? s.type}
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td className="p-2">
                        <button
                          onClick={() => handleRemoveEmployee(idx)}
                          className="text-xs text-red-600 hover:underline"
                        >
                          Quitar
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  );
}