"use client";

import { useState } from "react";
import { BookOpen, ChevronDown, Church } from "lucide-react";
import { Avatar } from "@/components/avatar";
import type { EtapaMontada, PessoaNaEtapa } from "@/lib/culto";
import { horaCurta } from "@/lib/datas";

const PARTES = {
  escola: { titulo: "Escola Sabatina", Icone: BookOpen },
  culto: { titulo: "Culto", Icone: Church },
} as const;

const ehPregacao = (e: EtapaMontada) => e.fonte?.tipo === "pregacao";

/** Até 3 avatares sobrepostos e um "+N". */
function Rostos({ pessoas }: { pessoas: PessoaNaEtapa[] }) {
  const mostrar = pessoas.slice(0, 3);
  const resto = pessoas.length - mostrar.length;
  return (
    <span className="flex shrink-0 -space-x-2">
      {mostrar.map((p, i) => (
        <Avatar key={`${p.nome}-${i}`} nome={p.nome} foto={p.foto_url ?? null} tamanho={26} className="ring-2 ring-white" />
      ))}
      {resto > 0 && (
        <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 ring-2 ring-white">
          +{resto}
        </span>
      )}
    </span>
  );
}

function resumoNomes(pessoas: PessoaNaEtapa[]) {
  const primeiros = pessoas.map((p) => p.nome.split(" ")[0]);
  return primeiros.length > 2 ? `${primeiros.slice(0, 2).join(", ")} e mais ${primeiros.length - 2}` : primeiros.join(" e ");
}

/** Linha do tempo vertical do culto; tocar na etapa mostra quem participa. */
export function LinhaDoCulto({ etapas }: { etapas: EtapaMontada[] }) {
  const [aberta, setAberta] = useState<string | null>(null);
  return (
    <div className="space-y-5">
      {(["escola", "culto"] as const).map((parte) => {
        const lista = etapas.filter((e) => e.parte === parte);
        if (!lista.length) return null;
        const { titulo, Icone } = PARTES[parte];
        const inicio = lista.find((e) => e.horario)?.horario;
        return (
          <section key={parte} className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200 sm:p-4">
            <header className="mb-2 flex items-center gap-2.5 px-1">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Icone size={17} />
              </span>
              <h2 className="flex-1 font-semibold text-slate-900">{titulo}</h2>
              {inicio && <span className="text-sm font-medium text-slate-500 tabular-nums">{horaCurta(inicio)}</span>}
            </header>

            <ol>
              {lista.map((e, i) => {
                const ativa = aberta === e.id;
                const tem = e.pessoas.length > 0;
                const destaque = ehPregacao(e) && tem;
                const ultima = i === lista.length - 1;
                return (
                  <li key={e.id} className="relative flex gap-3">
                    {/* trilho */}
                    <span className="relative flex w-4 shrink-0 justify-center">
                      {!ultima && <span className="absolute top-5 bottom-0 w-px bg-slate-200" />}
                      {i > 0 && <span className="absolute top-0 h-3.5 w-px bg-slate-200" />}
                      <span
                        className={`relative mt-3.5 h-2.5 w-2.5 rounded-full ${
                          tem ? "bg-indigo-500 ring-4 ring-indigo-100" : "border-2 border-slate-300 bg-white"
                        }`}
                      />
                    </span>

                    <div className="min-w-0 flex-1 pb-1">
                      <button
                        type="button"
                        disabled={!tem}
                        onClick={() => setAberta(ativa ? null : e.id)}
                        aria-expanded={tem ? ativa : undefined}
                        className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${
                          destaque
                            ? "bg-indigo-600 text-white"
                            : ativa
                              ? "bg-indigo-50"
                              : tem
                                ? "hover:bg-slate-50 active:bg-slate-100"
                                : "cursor-default"
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span
                            className={`block text-[15px] leading-5 ${
                              destaque ? "font-semibold" : tem ? "font-medium text-slate-900" : "text-slate-500"
                            }`}
                          >
                            {e.horario && (
                              <span className={`mr-1.5 tabular-nums ${destaque ? "text-indigo-200" : "text-indigo-600"}`}>
                                {horaCurta(e.horario)}
                              </span>
                            )}
                            {e.titulo}
                          </span>
                          {tem && !ativa && (
                            <span className={`block truncate text-xs ${destaque ? "text-indigo-100" : "text-slate-500"}`}>
                              {resumoNomes(e.pessoas)}
                              {destaque && e.pessoas[0].funcao ? ` · ${e.pessoas[0].funcao}` : ""}
                            </span>
                          )}
                        </span>
                        {tem && !ativa && <Rostos pessoas={e.pessoas} />}
                        {tem && (
                          <ChevronDown
                            size={16}
                            className={`shrink-0 transition ${ativa ? "rotate-180" : ""} ${destaque ? "text-indigo-200" : "text-slate-400"}`}
                          />
                        )}
                      </button>

                      {ativa && (
                        <div className="mt-1 mb-2 rounded-xl border border-indigo-100 bg-white px-3 py-2.5">
                          <ul className="divide-y divide-slate-100">
                            {e.pessoas.map((p, j) => (
                              <li key={`${p.nome}-${j}`} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                                <Avatar nome={p.nome} foto={p.foto_url ?? null} tamanho={36} />
                                <span className="min-w-0">
                                  <span className="block text-sm font-medium text-slate-900">{p.nome}</span>
                                  {p.funcao && <span className="block text-xs text-slate-500">{p.funcao}</span>}
                                </span>
                              </li>
                            ))}
                          </ul>
                          {e.origem && (
                            <p className="mt-2 inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                              {e.origem}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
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
