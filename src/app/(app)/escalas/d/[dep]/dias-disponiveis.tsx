const DIAS = [
  [0, "Dom"],
  [1, "Seg"],
  [2, "Ter"],
  [3, "Qua"],
  [4, "Qui"],
  [5, "Sex"],
  [6, "Sáb"],
] as const;

/** Dias da semana em que o associado pode servir (checkboxes "dias"); nenhum marcado = qualquer dia. */
export function CampoDiasDisponiveis({ padrao }: { padrao?: number[] | null }) {
  return (
    <fieldset>
      <legend className="text-xs font-medium text-slate-600">
        Dias em que pode participar <span className="font-normal text-slate-400">(nenhum marcado = qualquer dia)</span>
      </legend>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {DIAS.map(([n, rotulo]) => (
          <label key={n} className="cursor-pointer">
            <input type="checkbox" name="dias" value={n} defaultChecked={padrao?.includes(n)} className="peer sr-only" />
            <span className="block rounded-full bg-white px-3 py-1.5 text-sm font-medium text-slate-600 ring-1 ring-slate-200 transition peer-checked:bg-indigo-600 peer-checked:text-white peer-checked:ring-indigo-600 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-400">
              {rotulo}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** "Sáb, Dom" (vazio quando pode em qualquer dia). */
export function resumoDias(dias?: number[] | null) {
  if (!dias?.length) return "";
  return [6, 0, 1, 2, 3, 4, 5]
    .filter((d) => dias.includes(d))
    .map((d) => DIAS[d][1])
    .join(", ");
}
