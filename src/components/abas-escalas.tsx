import Link from "next/link";
import { Mic } from "lucide-react";
import { IconeDepartamento } from "@/components/icone-departamento";
import type { Departamento } from "@/lib/tipos";

/**
 * Abas da página Escalas: Pregação + departamentos que já têm equipe
 * (ou que a pessoa pode montar). Anciãos/pastor podem abrir qualquer um.
 */
export function AbasEscalas({
  ativa,
  departamentos,
  comEscala,
  editaveis,
  podeAbrirOutros,
  meus,
  semPregacao = false,
}: {
  ativa: string; // "pregacao" ou id do departamento
  departamentos: Departamento[];
  comEscala: Set<string>;
  editaveis: Set<string>;
  /** Anciãos/pastor: menu para começar a escala de qualquer departamento. */
  podeAbrirOutros: boolean;
  /** Participante: só os ministérios que acompanha (Minha conta → Ministérios que acompanho). */
  meus?: Set<string>;
  /** Esconde a aba Pregação (ninguém do ancionato preencheu ainda e a pessoa não é do ancionato). */
  semPregacao?: boolean;
}) {
  // O departamento que a pessoa lidera vem sempre primeiro (marcado "seu"); depois os outros.
  const visiveis = (
    meus
      ? departamentos.filter((d) => meus.has(d.id) || d.id === ativa)
      : departamentos.filter((d) => comEscala.has(d.id) || editaveis.has(d.id) || d.id === ativa)
  ).sort((a, b) => Number(editaveis.has(b.id)) - Number(editaveis.has(a.id)));
  const dele = !podeAbrirOutros && editaveis.size > 0; // líder: o próprio departamento primeiro, marcado "seu"
  const classe = (on: boolean) =>
    `flex shrink-0 snap-start items-center gap-1.5 rounded-lg px-3 py-2 text-sm whitespace-nowrap transition ${
      on ? "bg-indigo-50 font-semibold text-indigo-700" : "text-slate-600 hover:bg-slate-100"
    }`;
  return (
    <div className="flex items-stretch gap-2">
      <nav
        className="flex min-w-0 flex-1 snap-x gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
        aria-label="Escalas"
      >
        {visiveis
          .filter((d) => dele && editaveis.has(d.id))
          .map((d) => (
            <Link
              key={d.id}
              href={`/escalas/d/${d.id}`}
              className={classe(ativa === d.id)}
              aria-current={ativa === d.id ? "page" : undefined}
            >
              <IconeDepartamento nome={d.nome} sigla={d.sigla} />
              {d.nome}
              {dele && editaveis.has(d.id) && (
                <span className="rounded-full bg-indigo-600 px-1.5 text-[10px] leading-4 font-semibold text-white">seu</span>
              )}
            </Link>
          ))}
        {!semPregacao && (
          <Link href="/escalas" className={classe(ativa === "pregacao")} aria-current={ativa === "pregacao" ? "page" : undefined}>
            <Mic size={15} /> Pregação
          </Link>
        )}
        {visiveis
          .filter((d) => !(dele && editaveis.has(d.id)))
          .map((d) => (
            <Link
              key={d.id}
              href={`/escalas/d/${d.id}`}
              className={classe(ativa === d.id)}
              aria-current={ativa === d.id ? "page" : undefined}
            >
              <IconeDepartamento nome={d.nome} sigla={d.sigla} />
              {d.nome}
              {dele && editaveis.has(d.id) && (
                <span className="rounded-full bg-indigo-600 px-1.5 text-[10px] leading-4 font-semibold text-white">seu</span>
              )}
            </Link>
          ))}
      </nav>
    </div>
  );
}
