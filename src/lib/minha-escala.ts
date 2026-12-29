import { listarMinhasEscalas, obterRodizio } from "./consultas";
import { cultoDaData, ehDiaDeCulto, horarioDoCulto } from "./culto";
import { somarDias } from "./datas";
import { anciaoDaSemana } from "./rodizio";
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
  const ancionato = perfil.papel === "anciao" || perfil.papel === "pastor";
  const [escalas, todas, rodizio] = await Promise.all([
    listarMinhasEscalas(supabase, de, ate),
    ancionato
      ? supabase
          .from("escala_pregacao")
          .select("data, culto, titulo, horario, pregador_nome, anciao_id")
          .gte("data", de)
          .lte("data", ate)
          .returns<
            { data: string; culto: CultoPregacao; titulo: string | null; horario: string | null; pregador_nome: string | null; anciao_id: string | null }[]
          >()
          .then((r) => r.data ?? [])
      : Promise.resolve([]),
    ancionato ? obterRodizio(supabase) : Promise.resolve(null),
  ]);
  // Com rodízio, o responsável é o ancião da semana (não quem cadastrou o pregador, que pode ter feito
  // isso a pedido de outro); sem rodízio, quem assumiu o culto.
  const responsavel = (data: string, anciaoId: string | null) =>
    rodizio?.anciaos.length ? (anciaoDaSemana(rodizio, data)?.perfil_id ?? null) : anciaoId;
  const pregacoes = todas.filter((p) => responsavel(p.data, p.anciao_id) === perfil.id);
  // Semana do rodízio sem pregador cadastrado ainda: também é compromisso de quem está na semana.
  if (rodizio?.anciaos.length) {
    for (let d = de; d <= ate; d = somarDias(d, 1)) {
      const culto = cultoDaData(d);
      if (!ehDiaDeCulto(d) || !culto) continue;
      if (todas.some((p) => p.data === d && p.culto === culto.culto)) continue;
      if (responsavel(d, null) === perfil.id)
        pregacoes.push({ data: d, culto: culto.culto, titulo: null, horario: horarioDoCulto(d), pregador_nome: null, anciao_id: null });
    }
  }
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
      onde: rodizio?.anciaos.length ? "Pregação (ancião da semana)" : "Pregação (responsável)",
      detalhe: [nomeDoCulto({ culto: p.culto, titulo: p.titulo }), p.pregador_nome ? `pregador: ${p.pregador_nome}` : "pregador a definir"].join(" · "),
      href: `/escalas/${p.data}/${p.culto}`,
      resposta: null,
    })),
  ];
  return itens.sort((a, b) => a.data.localeCompare(b.data) || (a.horario ?? "").localeCompare(b.horario ?? ""));
}
