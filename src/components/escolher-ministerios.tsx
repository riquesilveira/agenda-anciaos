"use client";

import { Check } from "lucide-react";
import { IconeDepartamento } from "@/components/icone-departamento";

/**
 * Lista de ministérios para marcar (membro). Cada um vira um checkbox
 * `name="ministerio_id"`; o visual é de "chips" fáceis de tocar no celular.
 */
export function EscolherMinisterios({
  departamentos,
  marcados,
  aoMudar,
}: {
  departamentos: { id: string; nome: string; sigla?: string | null }[];
  marcados?: Iterable<string>;
  aoMudar?: () => void;
}) {
  const inicial = new Set(marcados ?? []);
  return (
    <div className="flex flex-wrap gap-2">
      {departamentos.map((d) => (
        <label key={d.id} className="cursor-pointer">
          <input
            type="checkbox"
            name="ministerio_id"
            value={d.id}
            defaultChecked={inicial.has(d.id)}
            onChange={aoMudar}
            className="peer sr-only"
          />
          <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm text-slate-700 ring-1 ring-slate-200 transition peer-checked:bg-indigo-600 peer-checked:text-white peer-checked:ring-indigo-600 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-400 [&_.marca]:hidden peer-checked:[&_.marca]:inline">
            <IconeDepartamento nome={d.nome} sigla={d.sigla ?? null} />
            {d.nome}
            <Check size={14} className="marca" />
          </span>
        </label>
      ))}
    </div>
  );
}
