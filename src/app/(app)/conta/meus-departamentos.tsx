"use client";

import { useState, useTransition } from "react";
import { salvarMeusDepartamentos } from "../acoes";

/** Líder: departamentos que lidera (corrige o que esqueceu de marcar no cadastro). */
export function MeusDepartamentos({
  departamentos,
  marcados,
}: {
  departamentos: { id: string; nome: string }[];
  marcados: string[];
}) {
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, iniciar] = useTransition();
  return (
    <form
      className="cartao space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        iniciar(async () => {
          const r = await salvarMeusDepartamentos(dados);
          setMsg(
            r.erro
              ? { ok: false, texto: r.erro }
              : { ok: true, texto: "Salvo!" },
          );
        });
      }}
    >
      <div>
        <h2 className="font-semibold">Departamentos que lidero</h2>
        <p className="text-sm text-slate-500">
          Esqueceu algum no cadastro? Marque aqui. O ancionato é avisado.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {departamentos.map((d) => (
          <label
            key={d.id}
            className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-sm has-[:checked]:border-indigo-300 has-[:checked]:bg-indigo-50"
          >
            <input
              type="checkbox"
              name="departamento_id"
              value={d.id}
              defaultChecked={marcados.includes(d.id)}
              onChange={() => setMsg(null)}
              className="accent-indigo-600"
            />
            <span className="truncate">{d.nome}</span>
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button className="botao" disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar"}
        </button>
        {msg && (
          <span
            className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}
          >
            {msg.texto}
          </span>
        )}
      </div>
    </form>
  );
}
