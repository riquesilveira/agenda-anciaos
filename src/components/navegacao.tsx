"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, CalendarDays, Church, ClipboardList, GraduationCap } from "lucide-react";

const LINKS = [
  { href: "/", rotulo: "Programações", curto: "Programações", icone: CalendarDays },
  { href: "/escalas", rotulo: "Escalas", curto: "Escalas", icone: ClipboardList },
  { href: "/culto", rotulo: "Culto", curto: "Culto", icone: Church },
  { href: "/classes", rotulo: "Classes", curto: "Classes", icone: GraduationCap },
  { href: "/departamentos", rotulo: "Igreja", curto: "Igreja", icone: Building2 },
];

/**
 * "Igreja" (gestão: link de entrada, acessos, departamentos) só para anciãos/pastor;
 * "Classes" só para quem coordena ou dá aula. `escalas`: para onde a aba Escalas leva.
 */
const links = (gestao?: boolean, classes?: boolean) =>
  LINKS.filter((l) => (l.href !== "/departamentos" || gestao) && (l.href !== "/classes" || classes));

/** Evento, nova programação e "Minhas" contam como "Programações". */
function estaAtivo(caminho: string, href: string) {
  if (href === "/") return caminho === "/" || caminho.startsWith("/programacoes") || caminho.startsWith("/minhas");
  return caminho === href || caminho.startsWith(`${href}/`);
}


/** Menu do topo (telas maiores). */
export function NavTopo({ gestao, escalas, classes }: { gestao?: boolean; escalas?: string; classes?: boolean }) {
  const caminho = usePathname();
  return (
    <nav className="hidden gap-1 sm:flex">
      {links(gestao, classes).map(({ href, rotulo, icone: Icone }) => {
        const ativo = estaAtivo(caminho, href);
        return (
          <Link
            key={href}
            href={href === "/escalas" && escalas ? escalas : href}
            aria-current={ativo ? "page" : undefined}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm transition-colors ${
              ativo ? "bg-indigo-50 font-semibold text-indigo-700" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Icone size={16} /> {rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barra inferior (celular). */
export function NavInferior({ gestao, escalas, classes }: { gestao?: boolean; escalas?: string; classes?: boolean }) {
  const caminho = usePathname();
  return (
    <nav
      className={`nav-inferior fixed inset-x-0 bottom-0 z-20 grid ${["", "", "", "grid-cols-3", "grid-cols-4", "grid-cols-5"][links(gestao, classes).length]} border-t border-slate-200 bg-white/95 shadow-[0_-2px_10px_rgba(15,23,42,0.06)] backdrop-blur sm:hidden`}
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {links(gestao, classes).map(({ href, curto, icone: Icone }) => {
        const ativo = estaAtivo(caminho, href);
        return (
          <Link
            key={href}
            href={href === "/escalas" && escalas ? escalas : href}
            aria-current={ativo ? "page" : undefined}
            className={`relative flex flex-col items-center gap-1 pt-2 pb-2.5 text-[11px] transition-colors ${
              ativo ? "font-semibold text-indigo-700" : "text-slate-500 active:text-slate-800"
            }`}
          >
            {/* tracinho em cima da aba ativa */}
            <span
              className={`absolute top-0 h-0.5 w-10 rounded-full transition-colors ${ativo ? "bg-indigo-600" : "bg-transparent"}`}
            />
            <span
              className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                ativo ? "bg-indigo-100" : ""
              }`}
            >
              <Icone size={22} strokeWidth={ativo ? 2.4 : 2} />
            </span>
            {curto}
          </Link>
        );
      })}
    </nav>
  );
}
