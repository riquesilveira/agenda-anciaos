import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { dataLonga, horaCurta, maiuscula } from "@/lib/datas";
import { quandoE } from "@/lib/escalas";
import type { Compromisso } from "@/lib/minha-escala";

const RESPOSTA = {
  confirmado: { texto: "Confirmado", classe: "bg-emerald-50 text-emerald-700" },
  recusado: { texto: "Não pode", classe: "bg-red-50 text-red-700" },
} as const;

/** Compromissos agrupados por dia ("Hoje", "Amanhã", "sábado, 2 de janeiro"). */
export function ListaCompromissos({ itens, hoje }: { itens: Compromisso[]; hoje: string }) {
  const dias = [...new Set(itens.map((i) => i.data))];
  return (
    <div className="space-y-3">
      {dias.map((d) => (
        <section key={d}>
          <h3 className={`mb-1.5 text-xs font-semibold tracking-wide uppercase ${d === hoje ? "text-indigo-700" : "text-slate-500"}`}>
            {maiuscula(quandoE(d, hoje))}
            {d === hoje || quandoE(d, hoje) === "amanhã" ? <span className="font-normal normal-case"> · {dataLonga(d)}</span> : null}
          </h3>
          <ul className="space-y-1.5">
            {itens
              .filter((i) => i.data === d)
              .map((i, n) => (
                <li key={`${i.href}-${n}`}>
                  <Link
                    href={i.href}
                    className="flex items-center gap-3 rounded-xl bg-white px-3 py-2.5 ring-1 ring-slate-200 transition hover:ring-indigo-300"
                  >
                    <span className="w-12 shrink-0 text-sm font-semibold text-slate-700 tabular-nums">{i.horario ? horaCurta(i.horario) : "—"}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold text-slate-900">{i.onde}</span>
                      {i.detalhe && <span className="block truncate text-xs text-slate-500">{i.detalhe}</span>}
                    </span>
                    {i.resposta && <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${RESPOSTA[i.resposta].classe}`}>{RESPOSTA[i.resposta].texto}</span>}
                    <ChevronRight size={16} className="shrink-0 text-slate-300" />
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
