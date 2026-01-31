import { createSupabaseBrowserClient } from "../supabase/client";

export async function login(email: string, password: string) {
  try {
    const supabase = createSupabaseBrowserClient();
    return await supabase.auth.signInWithPassword({ email, password });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch";
    return {
      data: null,
      error: { message } as { message: string },
    };
  }
}

export async function logout() {
  const supabase = createSupabaseBrowserClient();
  return supabase.auth.signOut();
}

export async function getSession() {
  const supabase = createSupabaseBrowserClient();
  return supabase.auth.getSession();
}

export async function getCurrentUser() {
  const supabase = createSupabaseBrowserClient();
  return supabase.auth.getUser();
}
