import { listarMinhasEscalas } from "./consultas";
import { nomeDoCulto } from "./pregacao";
import type { CultoPregacao, Perfil } from "./tipos";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Um compromisso da pessoa: escala de um departamento ou culto em que é a responsável pela pregação. */
export interface Compromisso {
  data: string;
  horario: string | null;
  onde: string; // "Música", "Pregação"
  detalhe: string | null; // função, nome do culto
  href: string;
  resposta: "confirmado" | "recusado" | null;
}

/** Compromissos da pessoa logada entre duas datas, em ordem. */
export async function meusCompromissos(
  supabase: SupabaseClient,
  perfil: Pick<Perfil, "id" | "papel">,
  de: string,
  ate: string,
): Promise<Compromisso[]> {
  const [escalas, pregacoes] = await Promise.all([
    listarMinhasEscalas(supabase, de, ate),
    perfil.papel === "anciao" || perfil.papel === "pastor"
      ? supabase
          .from("escala_pregacao")
          .select("data, culto, titulo, horario, pregador_nome")
          .eq("anciao_id", perfil.id)
          .gte("data", de)
          .lte("data", ate)
          .returns<{ data: string; culto: CultoPregacao; titulo: string | null; horario: string | null; pregador_nome: string | null }[]>()
          .then((r) => r.data ?? [])
      : Promise.resolve([]),
  ]);
  const itens: Compromisso[] = [
    ...escalas.map((e) => ({
      data: e.data,
      horario: e.horario,
      onde: e.departamento_nome,
      detalhe: [e.funcao, e.titulo].filter(Boolean).join(" · ") || null,
      href: `/escalas/d/${e.departamento_id}?mes=${e.data.slice(0, 7)}`,
      resposta: e.resposta,
    })),
    ...pregacoes.map((p) => ({
      data: p.data,
      horario: p.horario,
      onde: "Pregação (responsável)",
      detalhe: [nomeDoCulto({ culto: p.culto, titulo: p.titulo }), p.pregador_nome ? `pregador: ${p.pregador_nome}` : "pregador a definir"].join(" · "),
      href: `/escalas/${p.data}/${p.culto}`,
      resposta: null,
    })),
  ];
  return itens.sort((a, b) => a.data.localeCompare(b.data) || (a.horario ?? "").localeCompare(b.horario ?? ""));
}
