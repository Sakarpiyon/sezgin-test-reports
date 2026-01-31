import type { Locale } from "@/i18n";
import { createSupabaseBrowserClient } from "@/services/supabase/client";

type PublicQueryLogInput = {
  serial: string;
  locale: Locale;
};

export async function logPublicSerialQuery({
  serial,
  locale,
}: PublicQueryLogInput) {
  const supabase = createSupabaseBrowserClient();

  await supabase.from("public_query_logs").insert({
    serial,
    locale,
    created_at: new Date().toISOString(),
  });
}
