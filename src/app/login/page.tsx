import { LoginForm } from "@/components/LoginForm";
import { getSupabaseConfig } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const { url, key } = getSupabaseConfig();
  return <LoginForm supabaseUrl={url} supabaseKey={key} />;
}
