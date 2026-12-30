"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Check, UserPlus } from "lucide-react";
import { marcarChamada } from "../../acoes";

const TIPOS = [
  { tipo: "presenca", rotulo: "Presença", icone: Check },
  { tipo: "biblia", rotulo: "Bíblia", icone: BookOpen },
  { tipo: "visitante", rotulo: "Visitante", icone: UserPlus },
] as const;

/** Chamada rápida: um toque marca (e dá os pontos na hora); outro toque desmarca. */
export function Chamada({
  classeId,
  data,
  alunos,
  marcados,
  pontos,
}: {
  classeId: string;
  data: string;
  alunos: { id: string; nome: string }[];
  marcados: Record<string, string[]>;
  pontos: Record<string, number>;
}) {
  const router = useRouter();
  const [estado, setEstado] = useState(() => new Map(Object.entries(marcados).map(([k, v]) => [k, new Set(v)])));
  const [erro, setErro] = useState("");
  const [, startTransition] = useTransition();

  const alternar = (aluno: string, tipo: string) => {
    const atual = estado.get(aluno)?.has(tipo) ?? false;
    const novo = new Map(estado);
    const s = new Set(novo.get(aluno) ?? []);
    if (atual) s.delete(tipo);
    else s.add(tipo);
    novo.set(aluno, s);
    setEstado(novo);
    startTransition(async () => {
      const r = await marcarChamada(aluno, classeId, data, tipo, !atual);
      if (r.erro) {
        setErro(r.erro);
        setEstado(estado);
      } else setErro("");
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-2">
          <span className="text-slate-600">Dia</span>
          <input type="date" className="campo w-auto" value={data} onChange={(e) => e.target.value && router.push(`?aba=chamada&data=${e.target.value}`)} />
        </label>
        <span className="text-xs text-slate-500">
          {TIPOS.map((t) => `${t.rotulo} +${pontos[t.tipo] ?? 0}`).join(" · ")}
        </span>
      </div>
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <ul className="cartao divide-y divide-slate-100 p-0">
        {alunos.map((a) => {
          const s = estado.get(a.id);
          return (
            <li key={a.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5">
              <span className="min-w-0 flex-1 truncate font-medium text-slate-900">{a.nome}</span>
              <span className="flex gap-1.5">
                {TIPOS.map(({ tipo, rotulo, icone: Icone }) => {
                  const on = s?.has(tipo) ?? false;
                  return (
                    <button
                      key={tipo}
                      type="button"
                      aria-pressed={on}
                      onClick={() => alternar(a.id, tipo)}
                      className={`flex min-h-10 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition active:scale-95 ${
                        on ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Icone size={14} /> {rotulo}
                    </button>
                  );
                })}
              </span>
            </li>
          );
        })}
        {!alunos.length && <li className="px-4 py-4 text-sm text-slate-500">Cadastre os alunos na aba Alunos.</li>}
      </ul>
    </div>
  );
}
