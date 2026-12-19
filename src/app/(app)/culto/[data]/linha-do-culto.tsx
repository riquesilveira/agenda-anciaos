"use client";

import { useState } from "react";
import { BookOpen, ChevronDown, Church } from "lucide-react";
import { Avatar } from "@/components/avatar";
import type { EtapaMontada } from "@/lib/culto";
import { horaCurta } from "@/lib/datas";

const PARTES = {
  escola: { titulo: "Escola Sabatina", Icone: BookOpen },
  culto: { titulo: "Culto", Icone: Church },
} as const;

/** Linha do tempo vertical do culto; tocar na etapa mostra quem participa. */
export function LinhaDoCulto({ etapas }: { etapas: EtapaMontada[] }) {
  const [aberta, setAberta] = useState<string | null>(null);
  return (
    <div className="space-y-6">
      {(["escola", "culto"] as const).map((parte) => {
        const lista = etapas.filter((e) => e.parte === parte);
        if (!lista.length) return null;
        const { titulo, Icone } = PARTES[parte];
        return (
          <section key={parte} className="space-y-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-indigo-700 uppercase">
              <Icone size={16} /> {titulo}
            </h2>
            <ol className="relative ml-2 border-l-2 border-indigo-100 pl-5">
              {lista.map((e) => {
                const ativa = aberta === e.id;
                return (
                  <li key={e.id} className="relative pb-3 last:pb-0">
                    <span
                      className={`absolute top-3.5 -left-[27px] h-3 w-3 rounded-full ring-4 ring-white ${
                        e.semNinguem ? "bg-slate-300" : "bg-indigo-500"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setAberta(ativa ? null : e.id)}
                      aria-expanded={ativa}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                        ativa ? "border-indigo-300 bg-indigo-50/60" : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <span className="w-12 shrink-0 text-sm font-semibold text-indigo-700 tabular-nums">
                        {e.horario ? horaCurta(e.horario) : ""}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-slate-900">{e.titulo}</span>
                        {!ativa && e.pessoas.length > 0 && (
                          <span className="block truncate text-xs text-slate-500">{e.pessoas.map((p) => p.nome).join(", ")}</span>
                        )}
                        {!ativa && e.semNinguem && <span className="block text-xs text-slate-400">Ainda sem escala</span>}
                      </span>
                      {(e.pessoas.length > 0 || e.origem) && (
                        <ChevronDown size={16} className={`shrink-0 text-slate-400 transition ${ativa ? "rotate-180" : ""}`} />
                      )}
                    </button>
                    {ativa && (
                      <div className="mt-2 space-y-2 rounded-xl bg-white px-3 py-2.5 ring-1 ring-slate-200">
                        {e.pessoas.length ? (
                          <ul className="space-y-2">
                            {e.pessoas.map((p, i) => (
                              <li key={`${p.nome}-${i}`} className="flex items-center gap-2.5">
                                <Avatar nome={p.nome} foto={p.foto_url ?? null} tamanho={32} />
                                <span className="min-w-0">
                                  <span className="block text-sm font-medium text-slate-900">{p.nome}</span>
                                  {p.funcao && <span className="block text-xs text-slate-500">{p.funcao}</span>}
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-slate-500">Ninguém escalado para esta etapa ainda.</p>
                        )}
                        {e.origem && <p className="text-[11px] text-slate-400">Da escala: {e.origem}</p>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
