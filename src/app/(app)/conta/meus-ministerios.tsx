"use client";

import { useState, useTransition } from "react";
import { EscolherMinisterios } from "@/components/escolher-ministerios";
import { salvarMeusMinisterios } from "../acoes";

/** Membro: ministérios em que serve (aparecem primeiro nas Escalas). */
export function MeusMinisterios({
  departamentos,
  marcados,
  lider = false,
}: {
  departamentos: { id: string; nome: string; sigla: string | null }[];
  marcados: string[];
  /** Líder: o próprio departamento já aparece; aqui são os outros que quer acompanhar. */
  lider?: boolean;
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
          const r = await salvarMeusMinisterios(dados);
          setMsg(r.erro ? { ok: false, texto: r.erro } : { ok: true, texto: "Salvo!" });
        });
      }}
    >
      <div>
        <h2 className="font-semibold">Ministérios que acompanho</h2>
        <p className="text-sm text-slate-500">
          {lider
            ? "Além do seu departamento, escolha as escalas de outros ministérios que você quer ver."
            : "Escolha as escalas que você quer ver na aba Escalas."}
        </p>
      </div>
      <EscolherMinisterios departamentos={departamentos} marcados={marcados} aoMudar={() => setMsg(null)} />
      <div className="flex items-center gap-3">
        <button className="botao" disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar"}
        </button>
        {msg && <span className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.texto}</span>}
      </div>
    </form>
  );
}
