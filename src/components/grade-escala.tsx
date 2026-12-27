import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { eachDayOfInterval, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { nomeDoCulto, programacaoOcupaCulto, type CultoDoMes } from "@/lib/pregacao";
import { anciaoDaSemana, corDoRodizio, sabadoDaSemana } from "@/lib/rodizio";
import type { Pregacao, Programacao, RodizioSemana } from "@/lib/tipos";

/**
 * Grade do mês da escala de pregação. Dia sem pregador fica limpo (só o
 * número); com pregador, mostra o nome e a inicial do ancião responsável.
 * Anciãos/pastor clicam em qualquer dia para cadastrar (NovoPregadorRapido,
 * pelo data-pregacao-dia); clicar no nome abre os detalhes.
 */
export function GradeEscala({
  mes,
  hoje,
  cultos,
  porChave,
  siglas,
  podeAdicionar = false,
  rodizio = null,
  programacoes = [],
  avisos = [],
}: {
  mes: string; // yyyy-MM
  hoje: string;
  cultos: CultoDoMes[];
  porChave: Map<string, Pregacao>;
  siglas: Map<string, { sigla: string; cor: string }>;
  podeAdicionar?: boolean;
  /** Rodízio do ancião da semana: cada dia ganha a cor do ancião daquela semana. */
  rodizio?: Pick<RodizioSemana, "inicio" | "anciaos"> | null;
  /** Programações cujo pregador é escolhido por quem organiza (ocupam o culto fixo do dia). */
  programacoes?: Programacao[];
  /** Outras programações locais: destaque na quarta e no domingo (no sábado, só ocupa o culto se escolhe o pregador). */
  avisos?: Programacao[];
}) {
  const inicio = parseISO(`${mes}-01`);
  const dias = eachDayOfInterval({ start: startOfWeek(startOfMonth(inicio)), end: endOfWeek(endOfMonth(inicio)) }).map((d) =>
    format(d, "yyyy-MM-dd"),
  );

  // Passar o mouse num dia: a semana inteira do ancião acende (cor a 20%) e o dia sob o mouse fica mais forte (40%).
  const semanas = new Map<string, string>();
  for (const d of dias) {
    const semana = d.startsWith(mes) ? anciaoDaSemana(rodizio, d) : null;
    if (semana) semanas.set(sabadoDaSemana(d), corDoRodizio(semana, semana.indice).rgb);
  }
  const css = [...semanas]
    .map(
      ([s, rgb]) =>
        `.grade-pregacao:has([data-semana="${s}"]:hover) [data-semana="${s}"]{background-color:rgb(${rgb} / .2)}` +
        `.grade-pregacao.grade-pregacao [data-semana="${s}"][data-semana]:hover{background-color:rgb(${rgb} / .4)}`,
    )
    .join("");

  // Um dia por linha (só os dias com culto no mês), com espaço para o nome do pregador por extenso.
  const datas = [
    ...new Set([...cultos.filter((c) => c.data.startsWith(mes)).map((c) => c.data), ...programacoes.filter((p) => p.data.startsWith(mes)).map((p) => p.data)]),
  ].sort();
  const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  return (
    <div>
      {css && <style>{css}</style>}
      <ul className="grade-pregacao divide-y divide-slate-100 border-t border-slate-100">
        {datas.map((d) => {
          const proprias = programacoes.filter((p) => p.data === d);
          // Culto fixo sem pregador cadastrado dá lugar à programação que escolhe o próprio pregador.
          const doDia = cultos
            .filter((c) => c.data === d)
            .map((c) => ({ c, e: porChave.get(`${c.data}|${c.culto}`) }))
            .filter(({ c, e }) => e || !proprias.some((p) => programacaoOcupaCulto(c.culto, p, d)));
          const clicavel = podeAdicionar;
          const semana = anciaoDaSemana(rodizio, d);
          const cor = semana ? corDoRodizio(semana, semana.indice) : null;
          const dt = parseISO(d);
          return (
            <li
              key={d}
              data-pregacao-dia={clicavel ? d : undefined}
              title={semana ? `Semana de ${semana.nome}` : undefined}
              data-semana={semana ? sabadoDaSemana(d) : undefined}
              style={cor ? ({ "--cor-semana": cor.rgb } as React.CSSProperties) : undefined}
              className={`flex items-stretch gap-3 px-3 py-2.5 sm:px-5 ${clicavel ? "cursor-pointer transition hover:bg-slate-50" : ""} ${
                d < hoje ? "opacity-55" : ""
              }`}
            >
              <span
                className={`relative flex w-12 shrink-0 flex-col items-center justify-center rounded-xl py-1 ${
                  d === hoje ? "bg-indigo-600 text-white" : "bg-slate-50 text-slate-700"
                }`}
              >
                <span className={`text-[10px] font-semibold uppercase ${d === hoje ? "text-indigo-100" : "text-slate-500"}`}>{SEMANA[dt.getDay()]}</span>
                <span className="text-lg leading-6 font-bold">{format(dt, "d")}</span>
                {cor && <span className={`absolute top-1 right-1 h-2 w-2 rounded-full ${cor.ponto}`} />}
              </span>
              <span className="min-w-0 flex-1 space-y-1 self-center">
                {avisos
                  .filter((p) => cultos.some((c) => c.data === d && c.culto !== "sabado_manha" && programacaoOcupaCulto(c.culto, p, d)))
                  .map((p) => (
                    <Link
                      key={`aviso-${p.id}`}
                      href={`/programacoes/${p.id}`}
                      className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-900 ring-1 ring-amber-200"
                    >
                      <CalendarClock size={14} className="mt-px shrink-0 text-amber-600" />
                      <span className="min-w-0">
                        <b>{p.titulo}</b>
                        {p.hora_inicio ? ` · ${p.hora_inicio.slice(0, 5).replace(":", "h").replace("h00", "h")}` : ""}
                        {p.departamento?.nome ? ` · ${p.departamento.nome}` : ""}
                        <span className="block text-amber-700">Já tem programação neste dia — combine antes de marcar pregação.</span>
                      </span>
                    </Link>
                  ))}
                {proprias.map((p) => (
                  <Link key={p.id} href={`/programacoes/${p.id}`} className="block">
                    <span className="block text-xs text-slate-500">
                      {p.titulo}
                      {p.hora_inicio ? ` · ${p.hora_inicio.slice(0, 5).replace(":", "h").replace("h00", "h")}` : ""}
                      {p.departamento?.nome && <span className="ml-1 font-medium">· pregador escolhido por {p.departamento.nome}</span>}
                    </span>
                    {p.pregador_nome ? (
                      <span className="block truncate text-[15px] font-semibold text-slate-900">
                        {p.pregador_nome}
                      </span>
                    ) : (
                      <span className="block text-sm text-slate-400">Pregador a definir por quem organiza</span>
                    )}
                  </Link>
                ))}
                {doDia.map(({ c, e }) => {
                  const quem = e && !rodizio?.anciaos.length ? siglas.get(e.anciao_id) : undefined;
                  const conteudo = (
                    <>
                      <span className="block text-xs text-slate-500">
                        {nomeDoCulto({ culto: c.culto, titulo: e?.titulo })}
                        {e?.horario ? ` · ${e.horario.slice(0, 5).replace(":", "h").replace("h00", "h")}` : ""}
                        {quem && <span className="ml-1 font-medium">· resp. {quem.sigla}</span>}
                      </span>
                      {e?.pregador_nome ? (
                        <span className="block truncate text-[15px] font-semibold text-slate-900">{e.pregador_nome}</span>
                      ) : (
                        <span className="block text-sm text-slate-400">{clicavel ? "Toque para definir o pregador" : "Pregador a definir"}</span>
                      )}
                    </>
                  );
                  return clicavel ? (
                    <button key={c.culto} type="button" data-pregacao-culto={c.culto} className="block w-full text-left">
                      {conteudo}
                    </button>
                  ) : (
                    <Link key={c.culto} href={`/escalas/${c.data}/${c.culto}`} className="block">
                      {conteudo}
                    </Link>
                  );
                })}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
