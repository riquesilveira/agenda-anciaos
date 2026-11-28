import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/servidor";

export const dynamic = "force-dynamic";

/** Links antigos (/entrar/<código da igreja>, eram dos líderes): levam ao link de líderes com a igreja já escolhida. */
export default async function LinkAntigo({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(codigo)) redirect("/entrar");
  const { data } = await supabaseAdmin().from("igrejas").select("id").eq("codigo_entrada", codigo).maybeSingle();
  redirect(data ? `/entrar?como=lider&igreja=${data.id}` : "/entrar?como=lider");
}
