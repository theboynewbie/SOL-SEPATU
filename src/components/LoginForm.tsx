"use client";

import { useEffect, useState } from "react";
import {
  Eye,
  EyeSlash,
  Moon,
  SignIn,
  Sun,
  UserPlus,
} from "@phosphor-icons/react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const THEME_STORAGE_KEY = "solbersih-theme";

interface LoginFormProps {
  supabaseUrl?: string;
  supabaseKey?: string;
}

export function LoginForm({ supabaseUrl, supabaseKey }: LoginFormProps) {
  const [isDark, setIsDark] = useState(true);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      const darkActive = saved !== "light";
      setIsDark(darkActive);
      document.documentElement.classList.toggle("dark", darkActive);
    } catch {
      // Keep default dark mode if storage is unavailable.
    }
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // Ignore storage write failure.
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setInfo("");

    const supabase = createSupabaseBrowserClient(supabaseUrl, supabaseKey);
    if (!supabase) {
      setError("Konfigurasi Supabase belum tersedia di environment.");
      return;
    }

    if (!email.trim() || password.length < 6) {
      setError("Email dan password minimal 6 karakter wajib diisi.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(signInError.message);
          setBusy(false);
          return;
        }
        // Single hard navigation guarantees fresh auth cookies without double RSC refresh.
        window.location.replace("/");
        return;
      } else {
        if (!fullName.trim()) {
          setError("Nama lengkap wajib diisi.");
          setBusy(false);
          return;
        }
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
          },
        });
        if (signUpError) {
          setError(signUpError.message);
          setBusy(false);
          return;
        }
        if (data.session) {
          window.location.replace("/");
          return;
        } else {
          setInfo(
            "Akun berhasil dibuat. Cek email kamu untuk verifikasi sebelum masuk."
          );
          setBusy(false);
        }
      }
    } catch {
      setError("Gagal terhubung ke server.");
      setBusy(false);
    }
  };

  return (
    <main className="relative grid min-h-dvh bg-[var(--canvas)] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-[#0b0c10] lg:flex lg:flex-col lg:justify-end">
        <img
          src="/login-sneaker.jpg"
          alt="Perbandingan sebelum dan sesudah cuci sepatu bersama alat pembersih"
          width={960}
          height={1280}
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-40"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0b0c10] via-[#0b0c10]/75 to-[#0b0c10]/55"
          aria-hidden="true"
        />
        <div className="relative z-10 max-w-md space-y-3 p-10 xl:p-14">
          <p className="text-2xl font-bold leading-tight text-white xl:text-3xl">
            Kelola order cuci sepatu lebih rapi dalam satu layar.
          </p>
          <p className="text-sm leading-relaxed text-gray-200">
            Cetak nota thermal Bluetooth atau USB, pantau antrean sepatu dengan foto
            sebelum dan sesudah, serta atur akses Owner, Kasir, dan Teknisi.
          </p>
        </div>
      </div>

      <div className="relative flex min-h-dvh items-center justify-center p-4 sm:p-8">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? "Ubah ke mode terang" : "Ubah ke mode gelap"}
          className="fixed right-4 top-4 z-20 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--line-subtle)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
        >
          {isDark ? (
            <Sun size={20} aria-hidden="true" />
          ) : (
            <Moon size={20} aria-hidden="true" />
          )}
        </button>

        <div className="w-full max-w-md space-y-6 rounded-lg bg-[var(--surface)] p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <img
              src="/sosa-logo.png"
              alt="Logo SOSA Spa too clean"
              width={88}
              height={94}
              className="h-[88px] w-auto object-contain dark:brightness-150 dark:saturate-125"
            />
            <h1 className="mt-4 text-xl font-bold text-[var(--text-strong)]">
              SOSA Cashier
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {mode === "login"
                ? "Masuk dengan akun Owner, Kasir, atau Teknisi."
                : "Daftar akun Owner pertama untuk memulai toko."}
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-lg bg-[var(--surface-elevated)] p-1 ring-1 ring-[var(--line-subtle)]">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
                setInfo("");
              }}
              aria-pressed={mode === "login"}
              className={`min-h-[40px] rounded-md text-xs font-semibold ${
                mode === "login"
                  ? "bg-blue-600 text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-strong)]"
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError("");
                setInfo("");
              }}
              aria-pressed={mode === "register"}
              className={`min-h-[40px] rounded-md text-xs font-semibold ${
                mode === "register"
                  ? "bg-blue-600 text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-strong)]"
              }`}
            >
              Daftar Akun
            </button>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
            >
              {error}
            </p>
          )}
          {info && (
            <p
              role="status"
              className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
            >
              {info}
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label
                  htmlFor="auth-fullname"
                  className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
                >
                  Nama Lengkap
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="Nama pemilik atau staf"
                  className="surface-input min-h-[44px] w-full px-3 text-sm"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nama@email.com"
                className="surface-input min-h-[44px] w-full px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="surface-input min-h-[44px] w-full pl-3 pr-12 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "Sembunyikan password" : "Lihat password"
                  }
                  aria-pressed={showPassword}
                  className="absolute right-0 top-0 inline-flex h-[44px] w-[44px] items-center justify-center rounded-r-lg text-[var(--text-muted)] hover:text-[var(--text-strong)]"
                >
                  {showPassword ? (
                    <EyeSlash size={18} aria-hidden="true" />
                  ) : (
                    <Eye size={18} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {mode === "login" ? (
                <SignIn size={18} aria-hidden="true" />
              ) : (
                <UserPlus size={18} aria-hidden="true" />
              )}
              {busy
                ? "Memproses..."
                : mode === "login"
                ? "Masuk ke Aplikasi"
                : "Buat Akun"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
