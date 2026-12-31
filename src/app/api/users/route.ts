import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import { UserRole } from "@/lib/types";

const ALLOWED_ROLES: UserRole[] = ["owner", "kasir", "teknisi"];

async function requireOwner() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { error: NextResponse.json({ error: "Supabase belum dikonfigurasi." }, { status: 503 }) };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 }) };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, is_active, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !profile.is_active || profile.role !== "owner") {
    return { error: NextResponse.json({ error: "Akses khusus Owner." }, { status: 403 }) };
  }

  return { supabase, user, profile };
}

export async function GET() {
  const auth = await requireOwner();
  if ("error" in auth) return auth.error;

  const { data: users, error } = await auth.supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active, created_at")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data: logs } = await auth.supabase
    .from("activity_logs")
    .select("id, user_id, user_name, user_role, action, target_type, target_id, summary, created_at")
    .order("created_at", { ascending: false })
    .limit(30);

  return NextResponse.json({
    hasAdminKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    users: (users ?? []).map((u) => ({
      id: u.id,
      fullName: u.full_name,
      email: u.email,
      role: u.role,
      isActive: u.is_active,
      createdAt: u.created_at,
    })),
    logs: (logs ?? []).map((log) => ({
      id: log.id,
      userId: log.user_id,
      userName: log.user_name,
      userRole: log.user_role,
      action: log.action,
      targetType: log.target_type,
      targetId: log.target_id,
      summary: log.summary,
      createdAt: log.created_at,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requireOwner();
  if ("error" in auth) return auth.error;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      {
        error:
          "SUPABASE_SERVICE_ROLE_KEY belum diisi di .env.local / Vercel Environment Variables.",
      },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as {
      fullName?: string;
      email?: string;
      password?: string;
      role?: UserRole;
    };
    const fullName = body.fullName?.trim() ?? "";
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";
    const role: UserRole =
      body.role && ALLOWED_ROLES.includes(body.role) ? body.role : "kasir";

    if (!fullName || !email || password.length < 6) {
      return NextResponse.json(
        { error: "Nama, email, dan password minimal 6 karakter wajib diisi." },
        { status: 400 }
      );
    }

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
      app_metadata: { role },
    });

    if (createError || !created.user) {
      return NextResponse.json(
        { error: createError?.message ?? "Gagal membuat akun." },
        { status: 400 }
      );
    }

    const { data: inserted, error: profileError } = await admin
      .from("profiles")
      .insert({
        id: created.user.id,
        full_name: fullName,
        email,
        role,
        is_active: true,
      })
      .select("id, full_name, email, role, is_active, created_at")
      .single();

    if (profileError || !inserted) {
      return NextResponse.json(
        { error: profileError?.message ?? "Gagal menyimpan profil staf." },
        { status: 500 }
      );
    }

    await admin.from("activity_logs").insert({
      user_id: auth.user.id,
      user_name: auth.profile.full_name,
      user_role: auth.profile.role,
      action: "create_user",
      target_type: "profile",
      target_id: inserted.id,
      summary: `Menambah akun ${role}: ${fullName} (${email})`,
    });

    return NextResponse.json(
      {
        data: {
          id: inserted.id,
          fullName: inserted.full_name,
          email: inserted.email,
          role: inserted.role,
          isActive: inserted.is_active,
          createdAt: inserted.created_at,
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  const auth = await requireOwner();
  if ("error" in auth) return auth.error;

  try {
    const body = (await request.json()) as {
      id?: string;
      fullName?: string;
      role?: UserRole;
      isActive?: boolean;
    };
    if (!body.id) {
      return NextResponse.json({ error: "ID user wajib diisi." }, { status: 400 });
    }
    if (body.id === auth.user.id && body.isActive === false) {
      return NextResponse.json(
        { error: "Tidak dapat menonaktifkan akun sendiri." },
        { status: 400 }
      );
    }

    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (typeof body.fullName === "string" && body.fullName.trim()) {
      patch.full_name = body.fullName.trim();
    }
    if (body.role && ALLOWED_ROLES.includes(body.role)) {
      patch.role = body.role;
    }
    if (typeof body.isActive === "boolean") {
      patch.is_active = body.isActive;
    }

    const { data: updated, error } = await auth.supabase
      .from("profiles")
      .update(patch)
      .eq("id", body.id)
      .select("id, full_name, email, role, is_active, created_at")
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message ?? "Gagal memperbarui user." },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();
    if (admin && body.role && ALLOWED_ROLES.includes(body.role)) {
      await admin.auth.admin.updateUserById(body.id, {
        app_metadata: { role: body.role },
      });
    }

    await auth.supabase.from("activity_logs").insert({
      user_id: auth.user.id,
      user_name: auth.profile.full_name,
      user_role: auth.profile.role,
      action: "update_user",
      target_type: "profile",
      target_id: updated.id,
      summary: `Memperbarui akun ${updated.full_name}: role ${updated.role}, status ${
        updated.is_active ? "aktif" : "nonaktif"
      }`,
    });

    return NextResponse.json({
      data: {
        id: updated.id,
        fullName: updated.full_name,
        email: updated.email,
        role: updated.role,
        isActive: updated.is_active,
        createdAt: updated.created_at,
      },
    });
  } catch {
    return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
  }
}
