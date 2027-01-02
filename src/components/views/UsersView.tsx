"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowClockwise,
  ShieldCheck,
  UserPlus,
} from "@phosphor-icons/react";
import { formatDateTime } from "@/lib/format";
import { ActivityLog, UserProfile, UserRole } from "@/lib/types";

interface UsersViewProps {
  currentUser: UserProfile | null;
  onLoginClick: () => void;
}

const ROLE_LABEL: Record<UserRole, string> = {
  owner: "Owner / Admin",
  kasir: "Kasir",
  teknisi: "Teknisi",
};

const ROLE_BADGE_CLASS: Record<UserRole, string> = {
  owner: "bg-purple-100 text-purple-800 dark:bg-purple-950/90 dark:text-purple-300",
  kasir: "bg-blue-100 text-blue-800 dark:bg-blue-950/90 dark:text-blue-300",
  teknisi: "bg-amber-100 text-amber-800 dark:bg-amber-950/90 dark:text-amber-300",
};

const usersViewCache: {
  hasAdminKey: boolean;
  users: UserProfile[];
  logs: ActivityLog[];
  loaded: boolean;
} = {
  hasAdminKey: false,
  users: [],
  logs: [],
  loaded: false,
};

export function UsersView({ currentUser, onLoginClick }: UsersViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasAdminKey, setHasAdminKey] = useState(usersViewCache.hasAdminKey);
  const [users, setUsers] = useState<UserProfile[]>(usersViewCache.users);
  const [logs, setLogs] = useState<ActivityLog[]>(usersViewCache.logs);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("kasir");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");

  const loadUsers = useCallback(async () => {
    if (!currentUser || currentUser.role !== "owner") return;
    if (!usersViewCache.loaded) setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/users");
      const json = (await res.json()) as {
        error?: string;
        hasAdminKey?: boolean;
        users?: UserProfile[];
        logs?: ActivityLog[];
      };
      if (!res.ok) {
        setError(json.error ?? "Gagal memuat data user.");
        return;
      }
      const nextAdmin = Boolean(json.hasAdminKey);
      const nextUsers = json.users ?? [];
      const nextLogs = json.logs ?? [];
      usersViewCache.hasAdminKey = nextAdmin;
      usersViewCache.users = nextUsers;
      usersViewCache.logs = nextLogs;
      usersViewCache.loaded = true;
      setHasAdminKey(nextAdmin);
      setUsers(nextUsers);
      setLogs(nextLogs);
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setFeedback("");
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      setError("Nama, email, dan password minimal 6 karakter wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          role,
        }),
      });
      const json = (await res.json()) as { error?: string; data?: UserProfile };
      if (!res.ok) {
        setError(json.error ?? "Gagal menambahkan user.");
        return;
      }
      setFullName("");
      setEmail("");
      setPassword("");
      setRole("kasir");
      setFeedback(`Akun ${json.data?.fullName ?? ""} berhasil ditambahkan.`);
      await loadUsers();
    } catch {
      setError("Gagal menghubungi server.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateUser = async (
    id: string,
    patch: { role?: UserRole; isActive?: boolean }
  ) => {
    setError("");
    setFeedback("");
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...patch }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Gagal memperbarui akun.");
      return;
    }
    setFeedback("Hak akses user diperbarui.");
    await loadUsers();
  };

  if (!currentUser) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-strong)] sm:text-2xl">
            Manajemen User
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Kelola akun Owner, Kasir, dan Teknisi beserta riwayat aktivitas toko.
          </p>
        </div>

        <section className="surface-card space-y-4 p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck size={24} className="shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[var(--text-strong)]">
                Login Owner Diperlukan
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Database Supabase (`sosa-cashier`) sudah terhubung. Masuk dengan
                akun Owner (atau daftar akun pertama di halaman login) untuk
                mulai mengelola akun Kasir dan Teknisi.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLoginClick}
            className="min-h-[44px] rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Buka Halaman Login
          </button>
        </section>
      </div>
    );
  }

  if (currentUser.role !== "owner") {
    return (
      <div className="surface-card p-6">
        <h1 className="text-lg font-bold text-[var(--text-strong)]">
          Akses Terbatas
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Menu Manajemen User hanya dapat diakses oleh akun dengan role Owner.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 lg:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-strong)] sm:text-2xl">
            Manajemen User
          </h1>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Atur akun Owner, Kasir, dan Teknisi dengan hak akses terpisah via Supabase Auth.
          </p>
        </div>
        <button
          type="button"
          onClick={loadUsers}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text-primary)] ring-1 ring-[var(--line-subtle)] hover:bg-[var(--surface-hover)]"
        >
          <ArrowClockwise size={16} aria-hidden="true" />
          Muat Ulang
        </button>
      </div>

      {!hasAdminKey && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
          Untuk menambah akun staf langsung dari halaman ini, isi{" "}
          <code className="font-mono font-semibold">SUPABASE_SERVICE_ROLE_KEY</code>{" "}
          di file <code>.env.local</code> (atau Environment Variables Vercel).
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
        >
          {error}
        </p>
      )}
      {feedback && (
        <p
          role="status"
          className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
        >
          {feedback}
        </p>
      )}

      <section className="surface-card p-5">
        <h2 className="mb-4 text-base font-bold text-[var(--text-strong)]">
          Tambah Akun Staf Baru
        </h2>
        <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="user-name"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Nama Lengkap *
            </label>
            <input
              id="user-name"
              type="text"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Nama staf"
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="user-email"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Email *
            </label>
            <input
              id="user-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="kasir@toko.com"
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="user-pass"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Password *
            </label>
            <input
              id="user-pass"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Min. 6 karakter"
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="user-role"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-muted)]"
            >
              Role
            </label>
            <select
              id="user-role"
              value={role}
              onChange={(event) => setRole(event.target.value as UserRole)}
              className="surface-input min-h-[44px] w-full px-3 text-sm"
            >
              <option value="kasir">Kasir</option>
              <option value="teknisi">Teknisi</option>
              <option value="owner">Owner / Admin</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <UserPlus size={17} aria-hidden="true" />
              {submitting ? "Menyimpan..." : "Tambah"}
            </button>
          </div>
        </form>
      </section>

      <section className="surface-card overflow-hidden">
        <div className="p-5">
          <h2 className="text-base font-bold text-[var(--text-strong)]">
            Daftar User ({users.length})
          </h2>
        </div>
        {loading ? (
          <p className="border-t border-[var(--line-subtle)] p-6 text-sm text-[var(--text-muted)]">
            Memuat daftar user...
          </p>
        ) : users.length === 0 ? (
          <p className="border-t border-[var(--line-subtle)] p-6 text-sm text-[var(--text-muted)]">
            Belum ada user terdaftar.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-y border-[var(--line-subtle)] text-xs font-semibold text-[var(--text-muted)]">
                  <th className="px-5 py-3">Nama & Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3">Bergabung</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-subtle)]">
                {users.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  return (
                    <tr key={u.id} className="hover:bg-[var(--surface-hover)]">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[var(--text-strong)]">
                          {u.fullName} {isSelf ? "(Anda)" : ""}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`Ubah role ${u.fullName}`}
                          value={u.role}
                          onChange={(event) =>
                            handleUpdateUser(u.id, {
                              role: event.target.value as UserRole,
                            })
                          }
                          className="surface-input min-h-[40px] px-2.5 text-xs font-semibold"
                        >
                          <option value="owner">Owner / Admin</option>
                          <option value="kasir">Kasir</option>
                          <option value="teknisi">Teknisi</option>
                        </select>
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() =>
                            handleUpdateUser(u.id, { isActive: !u.isActive })
                          }
                          className={`min-h-[36px] rounded-full px-3 text-xs font-semibold disabled:opacity-60 ${
                            u.isActive
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-300"
                              : "bg-gray-200 text-gray-800 dark:bg-gray-800 dark:text-gray-300"
                          }`}
                        >
                          {u.isActive ? "Aktif" : "Nonaktif"}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-xs whitespace-nowrap text-[var(--text-muted)]">
                        {formatDateTime(u.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="surface-card overflow-hidden">
        <div className="p-5">
          <h2 className="text-base font-bold text-[var(--text-strong)]">
            Riwayat Aktivitas Terbaru
          </h2>
        </div>
        {logs.length === 0 ? (
          <p className="border-t border-[var(--line-subtle)] p-6 text-sm text-[var(--text-muted)]">
            Belum ada log aktivitas tercatat.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--line-subtle)] border-t border-[var(--line-subtle)]">
            {logs.map((log) => (
              <li key={log.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--text-strong)]">
                    {log.userName}
                  </span>{" "}
                  <span
                    className={`ml-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${ROLE_BADGE_CLASS[log.userRole]}`}
                  >
                    {ROLE_LABEL[log.userRole]}
                  </span>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {log.summary}
                  </p>
                </div>
                <span className="text-xs whitespace-nowrap text-[var(--text-muted)]">
                  {formatDateTime(log.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
