"use client";

import { useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { salvarConfigClasses } from "../../../acoes";
import type { ClassesConfig, NivelClasse } from "@/lib/tipos";

export function FormConfig({ config }: { config: ClassesConfig }) {
  const [niveis, setNiveis] = useState<NivelClasse[]>(config.niveis);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [pendente, startTransition] = useTransition();
  const campoPontos = (nome: string, rotulo: string, valor: number) => (
    <label className="block text-sm">
      <span className="rotulo">{rotulo}</span>
      <input className="campo" name={nome} type="number" min={0} max={1000} defaultValue={valor} inputMode="numeric" />
    </label>
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        startTransition(async () => {
          const r = await salvarConfigClasses(dados);
          setMsg(r.erro ? { tipo: "erro", texto: r.erro } : { tipo: "ok", texto: "Salvo." });
        });
      }}
      className="space-y-4"
    >
      <input type="hidden" name="departamento_id" value={config.departamento_id} />
      <section className="cartao space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Pontos da chamada</h2>
        <div className="grid grid-cols-3 gap-2">
          {campoPontos("pontos_presenca", "Presença", config.pontos_presenca)}
          {campoPontos("pontos_biblia", "Bíblia", config.pontos_biblia)}
          {campoPontos("pontos_visitante", "Visitante", config.pontos_visitante)}
        </div>
        <p className="text-xs text-slate-500">Vale para as próximas chamadas; o que já foi marcado não muda.</p>
      </section>

      <section className="cartao space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Níveis (pelos pontos do ano)</h2>
        <ul className="space-y-2">
          {niveis.map((n, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="w-6 text-center text-xs font-semibold text-slate-400">{i + 1}</span>
              <input
                className="campo flex-1"
                name="nivel_nome"
                value={n.nome}
                maxLength={30}
                placeholder="Nome do nível"
                onChange={(e) => setNiveis(niveis.map((x, j) => (j === i ? { ...x, nome: e.target.value } : x)))}
                aria-label={`Nome do nível ${i + 1}`}
              />
              <label className="flex items-center gap-1 text-xs text-slate-500">
                a partir de
                <input
                  className="campo w-24"
                  name="nivel_min"
                  type="number"
                  min={0}
                  value={i === 0 ? 0 : n.min}
                  readOnly={i === 0}
                  onChange={(e) => setNiveis(niveis.map((x, j) => (j === i ? { ...x, min: Number(e.target.value) } : x)))}
                  aria-label={`Pontos mínimos do nível ${i + 1}`}
                />
              </label>
              <button
                type="button"
                disabled={niveis.length <= 1}
                onClick={() => setNiveis(niveis.filter((_, j) => j !== i))}
                className="rounded p-1 text-slate-400 hover:text-red-600 disabled:opacity-30"
                aria-label={`Tirar nível ${i + 1}`}
              >
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setNiveis([...niveis, { nome: "", min: (niveis.at(-1)?.min ?? 0) + 100 }])}
          className="inline-flex items-center gap-1 text-sm text-indigo-700 hover:underline"
        >
          <Plus size={15} /> Adicionar nível
        </button>
      </section>

      {msg && <p className={`text-sm ${msg.tipo === "ok" ? "text-emerald-700" : "text-red-600"}`}>{msg.texto}</p>}
      <button className="botao w-full py-2.5" disabled={pendente}>
        {pendente ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}
