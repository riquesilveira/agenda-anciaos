import Link from "next/link";
import { eachDayOfInterval, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { CabecalhoSemana, NumeroDia } from "@/components/moldura";
import { nomeDoCulto, type CultoDoMes } from "@/lib/pregacao";
import { anciaoDaSemana, corDoRodizio, sabadoDaSemana } from "@/lib/rodizio";
import type { Pregacao, RodizioSemana } from "@/lib/tipos";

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
}: {
  mes: string; // yyyy-MM
  hoje: string;
  cultos: CultoDoMes[];
  porChave: Map<string, Pregacao>;
  siglas: Map<string, { sigla: string; cor: string }>;
  podeAdicionar?: boolean;
  /** Rodízio do ancião da semana: cada dia ganha a cor do ancião daquela semana. */
  rodizio?: Pick<RodizioSemana, "inicio" | "anciaos"> | null;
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

  return (
    <div>
      {css && <style>{css}</style>}
      <CabecalhoSemana />
      <div className="grade-pregacao grid grid-cols-7">
        {dias.map((d) => {
          const foraDoMes = !d.startsWith(mes);
          // Pregações cadastradas neste dia (com pregador, ou culto especial com nome).
          const doDia = foraDoMes
            ? []
            : cultos
                .filter((c) => c.data === d)
                .map((c) => ({ c, e: porChave.get(`${c.data}|${c.culto}`) }))
                .filter(({ c, e }) => e?.pregador_nome || (c.culto === "especial" && e));
          const clicavel = podeAdicionar && !foraDoMes;
          const semana = foraDoMes ? null : anciaoDaSemana(rodizio, d);
          return (
            <div
              key={d}
              data-pregacao-dia={clicavel ? d : undefined}
              title={semana ? `Semana de ${semana.nome}` : undefined}
              data-semana={semana ? sabadoDaSemana(d) : undefined}
              style={semana ? ({ "--cor-semana": corDoRodizio(semana, semana.indice).rgb } as React.CSSProperties) : undefined}
              className={`flex min-h-[4.5rem] flex-col gap-1 border-r border-b p-1 sm:min-h-32 sm:p-2 [&:nth-child(7n)]:border-r-0 ${
                semana
                  ? // A linha da grade some (fica com o fundo da cor) e o contorno da cor encosta no vizinho: sem espaço branco.
                    `border-slate-200/80 sm:border-transparent ${corDoRodizio(semana, semana.indice).fundo} sm:ring-1 sm:ring-inset ${corDoRodizio(semana, semana.indice).borda}`
                  : "border-slate-200/80"
              } ${clicavel ? `cursor-pointer transition ${semana ? "" : "hover:bg-slate-50"}` : ""} ${
                d < hoje && doDia.length ? "opacity-60" : ""
              }`}
            >
              <span className="flex items-center gap-1 self-center sm:mb-1 sm:self-start">
                <NumeroDia dia={d} hoje={hoje} foraDoMes={foraDoMes} />
                {/* Celular: bolinha da cor do ancião da semana ao lado do número (no computador é o contorno). */}
                {semana && <span className={`h-1.5 w-1.5 shrink-0 rounded-full sm:hidden ${corDoRodizio(semana, semana.indice).ponto}`} />}
              </span>
              {doDia.map(({ c, e }) => {
                // Com rodízio, a cor da semana já diz de quem é: sem a bolinha do responsável.
                const quem = e && !rodizio?.anciaos.length ? siglas.get(e.anciao_id) : undefined;
                const titulo = `${nomeDoCulto({ culto: c.culto, titulo: e?.titulo })}${e?.pregador_nome ? ` · ${e.pregador_nome}` : ""}`;
                const classe =
                  "flex w-full min-w-0 items-center gap-1.5 rounded-md border-l-2 border-l-indigo-500 bg-indigo-50 px-1 py-1 text-left text-[10px] leading-tight font-semibold text-indigo-900 hover:bg-indigo-100 sm:px-2 sm:text-xs";
                const conteudo = (
                  <>
                    {quem && (
                      <span
                        title="Ancião responsável"
                        className={`hidden h-4 min-w-4 shrink-0 items-center justify-center rounded-full px-0.5 text-[9px] font-bold text-white sm:flex ${quem.cor}`}
                      >
                        {quem.sigla}
                      </span>
                    )}
                    <span className="line-clamp-2 min-w-0">
                      {c.culto === "especial" && (
                        <span className="block text-[9px] font-medium opacity-70 sm:text-[10px]">{nomeDoCulto({ culto: c.culto, titulo: e?.titulo })}</span>
                      )}
                      {e?.pregador_nome ?? <span className="font-normal text-indigo-400">sem pregador</span>}
                    </span>
                  </>
                );
                // Anciãos/pastor: abre o mesmo cartão do cadastro (NovoPregadorRapido), já preenchido.
                return clicavel ? (
                  <button key={c.culto} type="button" data-pregacao-culto={c.culto} title={titulo} className={classe}>
                    {conteudo}
                  </button>
                ) : (
                  <Link key={c.culto} href={`/escalas/${c.data}/${c.culto}`} title={titulo} className={classe}>
                    {conteudo}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
