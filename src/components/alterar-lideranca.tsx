"use client";

import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import { alterarLideranca } from "@/app/(app)/acoes";
import { MAX_LIDERES } from "@/lib/permissoes";
import type { Papel } from "@/lib/tipos";

export interface DepartamentoParaLideranca {
  id: string;
  nome: string;
  /** Outros líderes (sem contar esta pessoa). */
  outros: string[];
}

const ROTULOS: Record<Papel, string> = { lider: "Líder", membro: "Membro (só vê)", anciao: "Ancião", pastor: "Pastor" };

/**
 * "Alterar": escolhe os departamentos que a pessoa lidera e o papel.
 * Ancião/pastor usa em Departamentos (líder/membro); o master, no painel.
 */
export function AlterarLideranca({
  pessoa,
  atuais,
  departamentos,
  papeis,
}: {
  pessoa: { id: string; nome: string; papel: Papel };
  atuais: string[];
  departamentos: DepartamentoParaLideranca[];
  papeis: Papel[];
}) {
  const [aberto, setAberto] = useState(false);
  const [papel, setPapel] = useState<Papel>(pessoa.papel);
  const [erro, setErro] = useState("");
  const [salvando, iniciar] = useTransition();
  const lidera = papel !== "membro";

  if (!aberto)
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
      >
        <Pencil size={13} /> Alterar
      </button>
    );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        setErro("");
        iniciar(async () => {
          const r = await alterarLideranca(dados);
          if (r.erro) setErro(r.erro);
          else setAberto(false);
        });
      }}
      className="mt-2 w-full space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3"
    >
      <input type="hidden" name="perfil_id" value={pessoa.id} />
      <p className="text-sm font-semibold text-slate-900">Alterar {pessoa.nome}</p>

      {papeis.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {papeis.map((p) => (
            <label
              key={p}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium ring-1 ${
                papel === p ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-600 ring-slate-200"
              }`}
            >
              <input type="radio" name="papel" value={p} checked={papel === p} onChange={() => setPapel(p)} className="sr-only" />
              {ROTULOS[p]}
            </label>
          ))}
        </div>
      )}
      {papeis.length <= 1 && <input type="hidden" name="papel" value={papel} />}

      {lidera ? (
        <div>
          <p className="mb-1.5 text-xs text-slate-500">Departamentos que lidera (máximo {MAX_LIDERES} líderes em cada):</p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {departamentos.map((d) => {
              const cheio = d.outros.length >= MAX_LIDERES && !atuais.includes(d.id);
              return (
                <label
                  key={d.id}
                  className={`flex items-start gap-2 rounded-lg bg-white px-2.5 py-1.5 text-sm ring-1 ring-slate-200 ${
                    cheio ? "opacity-50" : "cursor-pointer"
                  }`}
                >
                  <input
                    type="checkbox"
                    name="departamento_id"
                    value={d.id}
                    defaultChecked={atuais.includes(d.id)}
                    disabled={cheio}
                    className="mt-0.5 accent-indigo-600"
                  />
                  <span className="min-w-0">
                    {d.nome}
                    {d.outros.length > 0 && (
                      <span className="block truncate text-[11px] text-slate-400">
                        {cheio ? "completo: " : "com "}
                        {d.outros.join(", ")}
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-500">Membro só vê a agenda e as escalas; sai da liderança de todos os departamentos.</p>
      )}

      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <div className="flex gap-2">
        <button className="botao py-1.5 text-sm" disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar"}
        </button>
        <button type="button" className="botao-secundario py-1.5 text-sm" onClick={() => setAberto(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
