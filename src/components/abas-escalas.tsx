import Link from "next/link";
import { Mic } from "lucide-react";
import { IconeDepartamento } from "@/components/icone-departamento";
import { RolarParaAtivo } from "@/components/rolar-para-ativo";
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
    `flex shrink-0 snap-start items-center gap-1.5 rounded-lg border px-3 py-2 text-sm whitespace-nowrap transition ${
      on
        ? "border-indigo-600 bg-indigo-600 font-semibold text-white shadow-sm"
        : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:bg-indigo-50"
    }`;
  return (
    <div className="flex items-stretch gap-2">
      <RolarParaAtivo seletor={`nav[aria-label="Escalas"][data-ativa="${ativa}"]`} />
      <nav
        data-ativa={ativa}
        className="-mx-4 flex min-w-0 flex-1 snap-x scroll-px-4 gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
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
                <span className="rounded-full bg-indigo-600 px-1.5 text-[10px] ring-1 ring-white/70 leading-4 font-semibold text-white">
                  seu
                </span>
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
                <span className="rounded-full bg-indigo-600 px-1.5 text-[10px] ring-1 ring-white/70 leading-4 font-semibold text-white">
                  seu
                </span>
              )}
            </Link>
          ))}
      </nav>
    </div>
  );
}
