import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServidor } from "./supabase/servidor";
import type { Perfil } from "./tipos";

/**
 * Usuário logado + perfil. A identidade sempre vem do token da sessão,
 * nunca de um id enviado pelo cliente.
 *
 * `cache`: layout e página chamam isto na mesma requisição; a sessão e o
 * perfil são lidos uma vez só. `getClaims` confere a assinatura do token
 * (e, se preciso, consulta o Auth), como o `getUser`.
 */
export const exigirPerfil = cache(async () => {
  const supabase = await supabaseServidor();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) redirect("/login");

  const { data: perfil } = await supabase.from("perfis").select("*").eq("id", id).single<Perfil>();
  if (!perfil) redirect("/login?erro=sem-perfil");

  return { supabase, perfil };
});
