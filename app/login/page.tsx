"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Eye, EyeOff, ArrowRight, Loader2 } from "lucide-react";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "No se pudo iniciar sesión");
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Error de conexión");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-(--surface-card) rounded-3xl p-6 shadow-card space-y-5"
      >
        <div className="space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-(--peya-pink) text-white flex items-center justify-center font-bold text-lg shadow-sm">
            P
          </div>
          <div className="space-y-1">
            <h1 className="text-[22px] font-bold tracking-[-0.02em] text-(--ink-obsidian)">
              Control de Turnos
            </h1>
            <p className="text-[13px] text-(--ink-tertiary)">
              Ingresá la clave de supervisor para continuar
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="password"
            className="text-[12px] font-semibold text-(--ink-secondary) block"
          >
            Clave de acceso
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-(--ink-tertiary) absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              autoFocus
              className="w-full h-12 pl-10 pr-11 rounded-xl bg-(--surface-inset) text-[14px] text-(--ink-obsidian) placeholder:text-(--ink-muted) focus:bg-(--surface-card) focus:outline-none focus:ring-2 focus:ring-(--peya-pink) transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ocultar clave" : "Mostrar clave"}
              className="w-10 h-10 rounded-lg flex items-center justify-center text-(--ink-tertiary) hover:text-(--ink-obsidian) absolute right-1 top-1/2 -translate-y-1/2"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          {error && (
            <p className="text-[12px] font-medium text-(--status-absent) pt-0.5">
              {error}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-xl bg-(--peya-pink) hover:bg-(--peya-pink-hover) text-white font-semibold text-[14px] inline-flex items-center justify-center gap-2 disabled:opacity-50 transition-[background-color,transform] duration-150 active:scale-[0.98]"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Ingresando...</span>
            </>
          ) : (
            <>
              <span>Ingresar</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    </main>
  );
}