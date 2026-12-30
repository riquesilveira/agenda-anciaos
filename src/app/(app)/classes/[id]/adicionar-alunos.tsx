"use client";

import { useRef, useState, useTransition } from "react";
import { adicionarAlunos } from "../../acoes";

/** Um nome por linha: dá para colar a lista inteira da classe. */
export function AdicionarAlunos({ classeId }: { classeId: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [erro, setErro] = useState("");
  const [pendente, startTransition] = useTransition();
  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        startTransition(async () => {
          const r = await adicionarAlunos(dados);
          setErro(r.erro ?? "");
          if (!r.erro) form.current?.reset();
        });
      }}
      className="cartao space-y-2"
    >
      <input type="hidden" name="classe_id" value={classeId} />
      <label className="rotulo" htmlFor="nomes">
        Novos alunos
      </label>
      <textarea id="nomes" name="nomes" rows={3} className="campo" placeholder={"Um nome por linha\nDá para colar a lista toda"} required />
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <button className="botao w-full py-2" disabled={pendente}>
        {pendente ? "Cadastrando…" : "Cadastrar"}
      </button>
    </form>
  );
}
