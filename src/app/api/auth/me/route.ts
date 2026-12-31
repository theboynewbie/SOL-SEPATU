import { NextResponse } from "next/server";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { authenticated: false, configured: false, profile: null },
      { status: 200 }
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { authenticated: false, configured: true, profile: null },
      { status: 200 }
    );
  }

  const { data: existingProfile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active, created_at")
    .eq("id", user.id)
    .maybeSingle();

  if (existingProfile) {
    return NextResponse.json({
      authenticated: true,
      configured: true,
      profile: {
        id: existingProfile.id,
        fullName: existingProfile.full_name,
        email: existingProfile.email,
        role: existingProfile.role,
        isActive: existingProfile.is_active,
        createdAt: existingProfile.created_at,
      },
    });
  }

  // First login bootstrap: assign owner role if no profiles exist yet.
  const admin = createSupabaseAdminClient();
  if (admin) {
    const { count } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true });
    const role = (count ?? 0) === 0 ? "owner" : "kasir";
    const fullName =
      (typeof user.user_metadata?.full_name === "string" &&
        user.user_metadata.full_name.trim()) ||
      (user.email?.split("@")[0] ?? "Pengguna");

    const { data: inserted } = await admin
      .from("profiles")
      .insert({
        id: user.id,
        full_name: fullName,
        email: user.email ?? "",
        role,
        is_active: true,
      })
      .select("id, full_name, email, role, is_active, created_at")
      .single();

    await admin.auth.admin.updateUserById(user.id, {
      app_metadata: { role },
    });

    if (inserted) {
      return NextResponse.json({
        authenticated: true,
        configured: true,
        profile: {
          id: inserted.id,
          fullName: inserted.full_name,
          email: inserted.email,
          role: inserted.role,
          isActive: inserted.is_active,
          createdAt: inserted.created_at,
        },
      });
    }
  }

  return NextResponse.json({
    authenticated: true,
    configured: true,
    needsAdminKey: !admin,
    profile: null,
  });
}
