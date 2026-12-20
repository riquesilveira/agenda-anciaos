import Link from "next/link";
import { eachDayOfInterval, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { CabecalhoSemana, NumeroDia } from "@/components/moldura";
import { ehDiaDeCulto } from "@/lib/culto";

/**
 * Calendário do mês da aba Culto: os dias de culto (quarta, sábado, domingo) são clicáveis (abrem o programa
 * daquele culto); o escolhido fica marcado; o ponto mostra que já há alguém
 * escalado naquele sábado.
 */
export function GradeCulto({
  mes,
  hoje,
  selecionado,
  comEscala,
}: {
  mes: string;
  hoje: string;
  selecionado: string;
  comEscala: Set<string>;
}) {
  const inicio = parseISO(`${mes}-01`);
  const dias = eachDayOfInterval({ start: startOfWeek(startOfMonth(inicio)), end: endOfWeek(endOfMonth(inicio)) }).map((d) =>
    format(d, "yyyy-MM-dd"),
  );
  return (
    <div>
      <CabecalhoSemana />
      <div className="grid grid-cols-7">
        {dias.map((d) => {
          const foraDoMes = !d.startsWith(mes);
          const sabado = !foraDoMes && ehDiaDeCulto(d); // dia de culto: quarta, sábado ou domingo
          const escolhido = d === selecionado;
          const conteudo = (
            <>
              <span className="self-center sm:self-start">
                <NumeroDia dia={d} hoje={hoje} foraDoMes={foraDoMes} />
              </span>
              {sabado && (
                <span
                  className={`mt-auto flex items-center justify-center gap-1 rounded-md px-1 py-0.5 text-[10px] font-semibold sm:justify-start sm:px-2 sm:text-xs ${
                    escolhido ? "bg-indigo-600 text-white" : "bg-indigo-50 text-indigo-700"
                  }`}
                >
                  {comEscala.has(d) && (
                    <span className={`h-1.5 w-1.5 rounded-full ${escolhido ? "bg-white" : "bg-indigo-500"}`} />
                  )}
                  Culto
                </span>
              )}
            </>
          );
          const classe = `flex min-h-16 flex-col gap-1 border-r border-b border-slate-200/80 p-1 sm:min-h-24 sm:p-2 [&:nth-child(7n)]:border-r-0 ${
            escolhido ? "relative z-10 bg-indigo-50/60 ring-2 ring-indigo-500 ring-inset" : ""
          }`;
          return sabado ? (
            <Link
              key={d}
              href={`/culto/${d}`}
              scroll={false}
              className={`${classe} transition hover:bg-slate-50`}
              aria-current={escolhido ? "date" : undefined}
            >
              {conteudo}
            </Link>
          ) : (
            <div key={d} className={classe}>
              {conteudo}
            </div>
          );
        })}
      </div>
    </div>
  );
}
