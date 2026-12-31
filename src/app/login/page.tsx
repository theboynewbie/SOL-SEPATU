"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SignIn, UserPlus } from "@phosphor-icons/react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setInfo("");

    const supabase = createSupabaseBrowserClient();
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
          return;
        }
        router.push("/");
        router.refresh();
      } else {
        if (!fullName.trim()) {
          setError("Nama lengkap wajib diisi.");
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
          return;
        }
        if (data.session) {
          router.push("/");
          router.refresh();
        } else {
          setInfo(
            "Akun berhasil dibuat. Cek email kamu untuk verifikasi sebelum masuk."
          );
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--canvas)] p-4">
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
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Minimal 6 karakter"
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            />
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

        <p className="text-center text-xs text-[var(--text-muted)]">
          <Link href="/" className="font-semibold text-blue-600 hover:underline dark:text-blue-400">
            Kembali ke dashboard preview
          </Link>
        </p>
      </div>
    </main>
  );
}
