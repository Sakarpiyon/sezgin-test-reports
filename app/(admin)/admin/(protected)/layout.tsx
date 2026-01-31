import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/services/supabase/server";

type AdminLayoutProps = {
  children: ReactNode;
};

export default async function AdminProtectedLayout({
  children,
}: AdminLayoutProps) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    redirect("/admin/login?reason=unauthenticated");
  }

  const { data: profile, error } = await supabase
    .from("user_profiles")
    .select("role, active")
    .eq("user_id", session.user.id)
    .single();

  const adminEmails = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  const emailAllowed = session.user.email
    ? adminEmails.includes(session.user.email.toLowerCase())
    : false;

  if (
    error ||
    !profile ||
    (profile.role !== "admin" && profile.role !== "test_officer") ||
    !profile.active
  ) {
    if (!emailAllowed) {
      redirect("/admin/login?reason=unauthorized");
    }
  }

  return <>{children}</>;
}
