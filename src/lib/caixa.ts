import "server-only";
import { supabaseAdmin } from "./supabase/servidor";

export type TipoNotificacao = "cadastro" | "programacao" | "recusa";

/**
 * Grava uma notificação na caixa (sininho) de quem acompanha a igreja: os
 * anciãos/pastor dela, o master (dono do 7Líder, de qualquer igreja) e quem
 * mais for indicado (ex: líderes do departamento). Quem causou o evento não
 * recebe. O master de outra igreja vai para o painel master, onde vê tudo.
 * Chamar dentro de after(): nunca atrasa a resposta, e erro só vai para o log.
 */
export async function registrarNotificacao(n: {
  igrejaId: string;
  tipo: TipoNotificacao;
  titulo: string;
  corpo?: string | null;
  url?: string | null;
  autorId?: string | null;
  tambem?: string[];
}) {
  try {
    const db = supabaseAdmin();
    const { data: pessoas } = await db
      .from("perfis")
      .select("id, igreja_id, papel, master")
      .or(`master.eq.true,and(igreja_id.eq.${n.igrejaId},papel.in.(anciao,pastor))${n.tambem?.length ? `,id.in.(${n.tambem.join(",")})` : ""}`);
    const linhas = (pessoas ?? [])
      .filter((p) => p.id !== n.autorId)
      .map((p) => ({
        perfil_id: p.id as string,
        igreja_id: n.igrejaId,
        tipo: n.tipo,
        titulo: n.titulo.slice(0, 200),
        corpo: n.corpo?.slice(0, 500) ?? null,
        // Master de outra igreja não abre as páginas desta: leva ao painel master.
        url: p.igreja_id === n.igrejaId ? (n.url ?? null) : `/master?igreja=${n.igrejaId}`,
      }));
    if (linhas.length) {
      const { error } = await db.from("notificacoes").insert(linhas);
      if (error) console.error("Caixa de notificações: falha ao gravar", error);
    }
  } catch (e) {
    console.error("Caixa de notificações: falha", e);
  }
}
