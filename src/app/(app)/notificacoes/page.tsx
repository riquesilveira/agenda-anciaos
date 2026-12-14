import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarPlus, UserPlus, UserX } from "lucide-react";
import { ehLideranca } from "@/lib/permissoes";
import { exigirPerfil } from "@/lib/sessao";
import type { Notificacao } from "@/lib/tipos";
import { ZerarSino } from "./zerar-sino";

export const dynamic = "force-dynamic";

const ICONES = {
  cadastro: { Icone: UserPlus, classe: "bg-emerald-100 text-emerald-700" },
  programacao: { Icone: CalendarPlus, classe: "bg-indigo-100 text-indigo-700" },
  recusa: { Icone: UserX, classe: "bg-red-100 text-red-700" },
} as const;

const FUSO = "America/Sao_Paulo";
const diaDe = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: FUSO });
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });

function rotuloDoDia(dia: string, hoje: string, ontem: string) {
  if (dia === hoje) return "Hoje";
  if (dia === ontem) return "Ontem";
  const [a, m, d] = dia.split("-");
  return `${d}/${m}/${a}`;
}

/** Caixa de notificações: cadastros novos, programações criadas e recusas na escala. Abrir marca tudo como lido. */
export default async function Notificacoes() {
  const { supabase, perfil } = await exigirPerfil();
  if (!ehLideranca(perfil) && !perfil.master) redirect("/");

  const { data } = await supabase
    .from("notificacoes")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100)
    .returns<Notificacao[]>();
  const lista = data ?? [];
  // Abriu a caixa: o que não estava lido passa a lido (o destaque fica nesta visita).
  const tinhaNovas = lista.some((n) => !n.lida_em);
  if (tinhaNovas) {
    await supabase.from("notificacoes").update({ lida_em: new Date().toISOString() }).is("lida_em", null);
  }

  const agora = new Date().toISOString();
  const hoje = diaDe(agora);
  const ontem = diaDe(new Date(Date.now() - 86_400_000).toISOString());
  const porDia = new Map<string, Notificacao[]>();
  for (const n of lista) porDia.set(diaDe(n.created_at), [...(porDia.get(diaDe(n.created_at)) ?? []), n]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {tinhaNovas && <ZerarSino />}
      <div>
        <h1 className="text-lg font-semibold">Notificações</h1>
        <p className="text-sm text-slate-500">Cadastros novos, programações criadas e quem não vai poder na escala.</p>
      </div>

      {!lista.length && <p className="cartao text-sm text-slate-500">Nada por aqui ainda.</p>}

      {[...porDia.entries()].map(([dia, itens]) => (
        <section key={dia} className="space-y-2">
          <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{rotuloDoDia(dia, hoje, ontem)}</h2>
          <ul className="cartao divide-y divide-slate-100 p-0">
            {itens.map((n) => {
              const { Icone, classe } = ICONES[n.tipo];
              const conteudo = (
                <>
                  <span className={`shrink-0 rounded-lg p-2 ${classe}`}>
                    <Icone size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm ${n.lida_em ? "text-slate-700" : "font-semibold text-slate-900"}`}>{n.titulo}</span>
                    {n.corpo && <span className="block truncate text-xs text-slate-500">{n.corpo}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-xs text-slate-400">
                    {hora(n.created_at)}
                    {!n.lida_em && <span className="h-2 w-2 rounded-full bg-indigo-600" aria-label="nova" />}
                  </span>
                </>
              );
              return (
                <li key={n.id}>
                  {n.url ? (
                    <Link href={n.url} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                      {conteudo}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 px-4 py-3">{conteudo}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
