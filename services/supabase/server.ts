import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createSupabaseServerClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase env variables are missing");
  }

  const cookieStore = await cookies();

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      get(name) {
        return cookieStore.get(name)?.value;
      },
      set(name, value, options) {
        if (typeof (cookieStore as { set?: Function }).set === "function") {
          (cookieStore as { set: Function }).set({ name, value, ...options });
        }
      },
      remove(name, options) {
        if (typeof (cookieStore as { set?: Function }).set === "function") {
          (cookieStore as { set: Function }).set({ name, value: "", ...options });
        }
      },
    },
  });
}
