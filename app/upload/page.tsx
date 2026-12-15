"use client";

import { useState } from "react";
import {
  UploadCloud,
  Sparkles,
  CheckCircle2,
  Trash2,
  X,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
} from "lucide-react";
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
  const [isDragging, setIsDragging] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const addFiles = (incoming: FileList | File[]) => {
    const valid = Array.from(incoming).filter((f) =>
      f.type.startsWith("image/")
    );
    if (valid.length === 0) return;
    setFiles((prev) => [...prev, ...valid]);
    setErrorMsg(null);
    setStatusMsg(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    addFiles(e.target.files);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleRemoveFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleParseImages = async () => {
    if (files.length === 0) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const results: ParsedScheduleResponse[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setStatusMsg(
          `Analizando captura ${i + 1} de ${files.length} con IA...`
        );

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
              shifts:
                emp.shifts.length >= existing.shifts.length
                  ? emp.shifts
                  : existing.shifts,
            });
          }
        }
      }

      const mergedList = Array.from(mergedMap.values());
      setEmployees(mergedList);
      setStatusMsg(
        `Se extrajeron ${mergedList.length} empleados. Revisá los datos y confirmá abajo.`
      );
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
        `Semana guardada: ${data.employeesCount} empleados y ${data.shiftsCount} turnos actualizados.`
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

  const dates = Array.from(
    new Set(employees.flatMap((e) => e.shifts.map((s) => s.date)))
  ).sort();

  return (
    <main className="max-w-5xl mx-auto px-4 pt-5 pb-28 space-y-5">
      {/* Header */}
      <header className="space-y-0.5">
        <h1 className="text-[18px] font-bold tracking-[-0.02em]">
          Cargar horarios semanales
        </h1>
        <p className="text-[13px] text-(--ink-tertiary)">
          Subí las capturas de WhatsApp de la semana. Se procesan en orden y se
          unifican solas.
        </p>
      </header>

      {/* Dropzone */}
      <section className="bg-(--surface-card) rounded-2xl p-4 shadow-card space-y-4">
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
            isDragging
              ? "border-(--peya-pink) bg-(--peya-pink-soft)/50"
              : "border-(--border-strong) bg-(--floor-canvas)/60 hover:border-(--peya-pink)/60 hover:bg-(--peya-pink-soft)/25"
          }`}
        >
          <span className="w-11 h-11 rounded-2xl bg-(--peya-pink-soft) text-(--peya-pink) flex items-center justify-center">
            <UploadCloud className="w-5 h-5" />
          </span>
          <div className="space-y-0.5">
            <p className="text-[14px] font-semibold text-(--ink-obsidian)">
              Tocá para elegir capturas o arrastralas acá
            </p>
            <p className="text-[12px] text-(--ink-tertiary)">
              PNG, JPG o WebP · Podés subir varias a la vez
            </p>
          </div>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {/* Chips de archivos seleccionados */}
        {files.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {files.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-xl bg-(--surface-inset) text-[12px] font-medium text-(--ink-secondary) max-w-full"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-(--peya-plum) shrink-0" />
                  <span className="truncate max-w-[180px]">{file.name}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveFile(idx)}
                    disabled={loading}
                    aria-label={`Quitar ${file.name}`}
                    className="w-6 h-6 rounded-lg flex items-center justify-center text-(--ink-tertiary) hover:text-(--status-absent) hover:bg-(--surface-card) disabled:opacity-40"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              onClick={handleParseImages}
              disabled={loading}
              className="w-full sm:w-auto h-11 px-5 rounded-xl bg-(--peya-pink) hover:bg-(--peya-pink-hover) text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 transition-[background-color,transform] duration-150 active:scale-[0.98]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Procesando...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>
                    Extraer horarios ({files.length}{" "}
                    {files.length === 1 ? "imagen" : "imágenes"})
                  </span>
                </>
              )}
            </button>
          </div>
        )}
      </section>

      {/* Feedback */}
      {statusMsg && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-(--peya-plum-soft) text-(--peya-plum) text-[13px] font-medium">
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-(--status-present) shrink-0" />
          )}
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-(--status-absent-soft) text-(--status-absent) text-[13px] font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Tabla de previsualización */}
      {employees.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-bold text-(--ink-obsidian)">
                Previsualización ({employees.length} empleados)
              </h2>
              <p className="text-[12px] text-(--ink-tertiary)">
                Podés corregir nombres o roles antes de confirmar.
              </p>
            </div>

            <button
              onClick={handleSave}
              disabled={saving}
              className="h-11 px-5 rounded-xl bg-(--status-present) text-white text-[14px] font-semibold inline-flex items-center gap-2 hover:brightness-95 disabled:opacity-50 transition-[filter,transform] duration-150 active:scale-[0.98]"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirmar y guardar semana</span>
                </>
              )}
            </button>
          </div>

          <div className="overflow-x-auto bg-(--surface-card) rounded-2xl shadow-card">
            <table className="w-full text-[13px] text-left">
              <thead className="bg-(--floor-canvas) border-b border-(--border-subtle) text-[11px] font-semibold uppercase tracking-[0.04em] text-(--ink-tertiary)">
                <tr>
                  <th className="p-3">Empleado</th>
                  <th className="p-3">Rol</th>
                  {dates.map((d) => (
                    <th
                      key={d}
                      className="p-3 whitespace-nowrap font-mono tabular-nums"
                    >
                      {d.slice(5)}
                    </th>
                  ))}
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-(--border-subtle)">
                {employees.map((emp, idx) => {
                  const shiftByDate = new Map(
                    emp.shifts.map((s) => [s.date, s])
                  );
                  return (
                    <tr
                      key={idx}
                      className="hover:bg-(--surface-hover)/50 transition-colors"
                    >
                      <td className="p-2.5">
                        <input
                          value={emp.fullName}
                          onChange={(e) =>
                            handleFieldChange(idx, "fullName", e.target.value)
                          }
                          className="w-44 px-2.5 py-1.5 rounded-lg bg-(--surface-inset) text-[13px] font-medium text-(--ink-obsidian) focus:bg-(--surface-card) focus:outline-none focus:ring-2 focus:ring-(--peya-pink)"
                        />
                      </td>
                      <td className="p-2.5">
                        <input
                          value={emp.role ?? ""}
                          placeholder="Sin rol"
                          onChange={(e) =>
                            handleFieldChange(idx, "role", e.target.value)
                          }
                          className="w-32 px-2.5 py-1.5 rounded-lg bg-(--surface-inset) text-[12px] text-(--ink-secondary) focus:bg-(--surface-card) focus:outline-none focus:ring-2 focus:ring-(--peya-pink)"
                        />
                      </td>
                      {dates.map((d) => {
                        const s = shiftByDate.get(d);
                        if (!s) {
                          return (
                            <td
                              key={d}
                              className="p-2.5 text-(--ink-muted) text-center"
                            >
                              —
                            </td>
                          );
                        }
                        return (
                          <td key={d} className="p-2.5 whitespace-nowrap">
                            {s.type === "WORK" ? (
                              <span className="font-mono text-[12px] font-medium tabular-nums bg-(--peya-plum-soft) text-(--peya-plum) px-2 py-1 rounded-md">
                                {s.startTime}–{s.endTime ?? "?"}
                              </span>
                            ) : (
                              <span
                                className={`text-[11px] font-semibold px-2 py-1 rounded-md ${
                                  s.type === "FREE"
                                    ? "bg-(--surface-inset) text-(--ink-tertiary)"
                                    : "bg-(--status-leave-soft) text-(--status-leave)"
                                }`}
                              >
                                {SHIFT_LABELS[s.type] ?? s.type}
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td className="p-2.5 text-right">
                        <button
                          onClick={() => handleRemoveEmployee(idx)}
                          aria-label={`Quitar a ${emp.fullName}`}
                          className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-(--ink-tertiary) hover:text-(--status-absent) hover:bg-(--status-absent-soft) transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}