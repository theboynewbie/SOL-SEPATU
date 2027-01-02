import { redirect } from "next/navigation";
import { PosAppShell } from "@/components/PosAppShell";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { UserProfile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialUser: UserProfile | null = null;
  const supabase = await createSupabaseServerClient();

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      redirect("/login");
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, full_name, email, role, is_active, created_at")
      .eq("id", user.id)
      .maybeSingle();

    if (profile) {
      initialUser = {
        id: profile.id,
        fullName: profile.full_name,
        email: profile.email,
        role: profile.role as UserProfile["role"],
        isActive: Boolean(profile.is_active),
        createdAt: profile.created_at,
      };
    }
  }

  return <PosAppShell initialUser={initialUser} />;
}
