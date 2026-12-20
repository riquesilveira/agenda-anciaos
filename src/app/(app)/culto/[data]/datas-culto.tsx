"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cultoDaData } from "@/lib/culto";
import { maiuscula, nomeDoMes } from "@/lib/datas";

const MES_CURTO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/**
 * Topo da aba Culto (celular): o mês com setas para trocar e, embaixo, os
 * sábados daquele mês em "pills". O escolhido fica destacado.
 */
export function DatasCulto({
  sabados,
  mes,
  anterior,
  posterior,
  selecionado,
  proximo,
  comEscala,
}: {
  sabados: string[];
  mes: string;
  /** Primeiro culto do mês anterior/seguinte (null: não há antes de janeiro/2027). */
  anterior: string | null;
  posterior: string;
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
      <div className="flex items-center gap-1">
        {anterior ? (
          <Link
            href={`/culto/${anterior}`}
            scroll={false}
            className="rounded-lg p-1.5 text-slate-600 active:bg-slate-200"
            aria-label="Mês anterior"
          >
            <ChevronLeft size={22} />
          </Link>
        ) : (
          <span className="p-1.5 text-slate-200" aria-hidden>
            <ChevronLeft size={22} />
          </span>
        )}
        <h1 className="flex-1 text-center text-xl font-bold tracking-tight text-slate-900">{maiuscula(nomeDoMes(mes))}</h1>
        <Link
          href={`/culto/${posterior}`}
          scroll={false}
          className="rounded-lg p-1.5 text-slate-600 active:bg-slate-200"
          aria-label="Próximo mês"
        >
          <ChevronRight size={22} />
        </Link>
      </div>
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
              <span
                className={`text-[10px] font-semibold tracking-wide uppercase ${ativo ? "text-indigo-100" : "text-slate-400"}`}
              >
                {marca ?? cultoDaData(d)?.curto}
              </span>
              <span className="text-lg leading-6 font-bold">{Number(d.slice(8))}</span>
              <span className={`text-[11px] ${ativo ? "text-indigo-100" : "text-slate-500"}`}>
                {MES_CURTO[Number(d.slice(5, 7)) - 1]}
              </span>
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
