"use client";

import { useState, useTransition } from "react";
import { definirEditorCulto } from "../../acoes";

const PAPEIS: Record<string, string> = { anciao: "ancião", pastor: "pastor", lider: "líder", membro: "participante" };

/** Só o master vê: marca quem da igreja pode editar o programa do culto. */
export function QuemEdita({ pessoas }: { pessoas: { id: string; nome: string; papel: string; edita: boolean }[] }) {
  const [marcados, setMarcados] = useState(() => new Set(pessoas.filter((p) => p.edita).map((p) => p.id)));
  const [erro, setErro] = useState("");
  const [, iniciar] = useTransition();

  return (
    <section className="space-y-2 rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <h2 className="text-sm font-semibold text-slate-900">Quem pode editar o programa desta igreja</h2>
      <p className="text-xs text-slate-500">Só você vê esta parte. As pessoas marcadas veem o botão “Editar programa” na aba Culto.</p>
      <ul className="divide-y divide-slate-100">
        {pessoas.map((p) => (
          <li key={p.id}>
            <label className="flex cursor-pointer items-center gap-3 py-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-indigo-600"
                checked={marcados.has(p.id)}
                onChange={(e) => {
                  const pode = e.target.checked;
                  setErro("");
                  setMarcados((s) => {
                    const n = new Set(s);
                    if (pode) n.add(p.id);
                    else n.delete(p.id);
                    return n;
                  });
                  iniciar(async () => {
                    const r = await definirEditorCulto(p.id, pode);
                    if (r.erro) {
                      setErro(r.erro);
                      setMarcados((s) => {
                        const n = new Set(s);
                        if (pode) n.delete(p.id);
                        else n.add(p.id);
                        return n;
                      });
                    }
                  });
                }}
              />
              <span className="min-w-0 flex-1 truncate">{p.nome}</span>
              <span className="text-xs text-slate-400">{PAPEIS[p.papel] ?? p.papel}</span>
            </label>
          </li>
        ))}
      </ul>
      {erro && <p className="text-sm text-red-600">{erro}</p>}
    </section>
  );
}
