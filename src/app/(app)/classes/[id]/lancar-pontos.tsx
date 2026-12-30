"use client";

import { useRef, useState, useTransition } from "react";
import { lancarPontos } from "../../acoes";

/** Pontos avulsos para um ou vários alunos (ex: "todos da gincana +20"). */
export function LancarPontos({ classeId, hoje, alunos }: { classeId: string; hoje: string; alunos: { id: string; nome: string }[] }) {
  const form = useRef<HTMLFormElement>(null);
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [pendente, startTransition] = useTransition();
  const [pontos, setPontos] = useState("10");

  const marcarTodos = (v: boolean) => form.current?.querySelectorAll<HTMLInputElement>('input[name="aluno_id"]').forEach((c) => (c.checked = v));

  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        startTransition(async () => {
          const r = await lancarPontos(dados);
          if (r.erro) setMsg({ tipo: "erro", texto: r.erro });
          else {
            setMsg({ tipo: "ok", texto: `Pontos lançados para ${r.ok} ${r.ok === 1 ? "aluno" : "alunos"}.` });
            marcarTodos(false);
            const motivo = form.current?.elements.namedItem("motivo") as HTMLInputElement | null;
            if (motivo) motivo.value = "";
          }
        });
      }}
      className="space-y-3"
    >
      <input type="hidden" name="classe_id" value={classeId} />
      <div className="cartao space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-sm">
            <span className="rotulo">Pontos</span>
            <input className="campo" name="pontos" type="number" inputMode="numeric" min={-1000} max={1000} value={pontos} onChange={(e) => setPontos(e.target.value)} required />
          </label>
          <label className="block text-sm">
            <span className="rotulo">Dia</span>
            <input className="campo" name="data" type="date" defaultValue={hoje} required />
          </label>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[5, 10, 20, 50, -10].map((n) => (
            <button key={n} type="button" onClick={() => setPontos(String(n))} className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-700 hover:bg-slate-50">
              {n > 0 ? `+${n}` : n}
            </button>
          ))}
        </div>
        <label className="block text-sm">
          <span className="rotulo">Motivo</span>
          <input className="campo" name="motivo" maxLength={120} placeholder="Ex: gincana, prova, participação" required />
        </label>
      </div>

      <div className="cartao space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-slate-800">Quem ganha</span>
          <span className="flex gap-3 text-xs">
            <button type="button" onClick={() => marcarTodos(true)} className="text-indigo-700 hover:underline">
              Todos
            </button>
            <button type="button" onClick={() => marcarTodos(false)} className="text-slate-500 hover:underline">
              Nenhum
            </button>
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {alunos.map((a) => (
            <label key={a.id} className="flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm hover:bg-slate-50">
              <input type="checkbox" name="aluno_id" value={a.id} className="h-4 w-4" />
              {a.nome}
            </label>
          ))}
        </div>
      </div>

      {msg && <p className={`text-sm ${msg.tipo === "ok" ? "text-emerald-700" : "text-red-600"}`}>{msg.texto}</p>}
      <button className="botao w-full py-2.5" disabled={pendente}>
        {pendente ? "Lançando…" : "Lançar pontos"}
      </button>
    </form>
  );
}
