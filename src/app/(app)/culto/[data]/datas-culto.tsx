"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { maiuscula, nomeDoMes } from "@/lib/datas";

const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/**
 * Topo da aba Culto: o mês do culto escolhido e uma fileira de "pills" com os
 * sábados anteriores e seguintes. O escolhido fica destacado e centralizado.
 */
export function DatasCulto({
  sabados,
  selecionado,
  proximo,
  comEscala,
}: {
  sabados: string[];
  selecionado: string;
  /** O próximo culto (hoje, se for sábado): marcado como "Próximo"/"Hoje". */
  proximo: { data: string; hoje: boolean };
  comEscala: string[];
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [selecionado]);
  const temEscala = new Set(comEscala);
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">{maiuscula(nomeDoMes(selecionado.slice(0, 7)))}</h1>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
        {sabados.map((d) => {
          const ativo = d === selecionado;
          const marca = d === proximo.data ? (proximo.hoje ? "Hoje" : "Próximo") : null;
          return (
            <Link
              key={d}
              ref={ativo ? ref : undefined}
              href={`/culto/${d}`}
              scroll={false}
              aria-current={ativo ? "date" : undefined}
              className={`relative flex shrink-0 flex-col items-center rounded-2xl border px-3.5 py-2 transition ${
                ativo
                  ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
              }`}
            >
              <span className={`text-[10px] font-semibold tracking-wide uppercase ${ativo ? "text-indigo-100" : "text-slate-400"}`}>
                {marca ?? "Sáb"}
              </span>
              <span className="text-lg leading-6 font-bold">{Number(d.slice(8))}</span>
              <span className={`text-[11px] ${ativo ? "text-indigo-100" : "text-slate-500"}`}>{MES_CURTO[Number(d.slice(5, 7)) - 1]}</span>
              {temEscala.has(d) && (
                <span className={`absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full ${ativo ? "bg-white" : "bg-indigo-500"}`} />
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
