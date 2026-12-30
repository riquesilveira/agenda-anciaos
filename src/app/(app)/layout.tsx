import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Suspense } from "react";
import { Bell, ShieldCheck } from "lucide-react";
import { AtivarNotificacoes } from "@/components/ativar-notificacoes";
import { LembrarPagina } from "@/components/lembrar-pagina";
import { MarcarAppInstalado } from "@/components/marcar-app-instalado";
import { BotaoNova } from "@/components/botao-nova";
import { NavInferior, NavTopo } from "@/components/navegacao";
import { SeletorIgreja } from "@/components/seletor-igreja";
import { ehLideranca } from "@/lib/permissoes";
import { exigirPerfil } from "@/lib/sessao";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const { supabase, perfil } = await exigirPerfil();
  const soLeitura = perfil.papel === "membro";
  // Sininho: caixa de notificações para anciãos/pastor e o master.
  const temCaixa = perfil.master || perfil.papel === "anciao" || perfil.papel === "pastor";
  // As três consultas do cabeçalho vão juntas (antes uma esperava a outra).
  const [{ data: igrejas }, { count: naoLidas }, { data: primeiro }, { data: comClasses }, { count: daAula }, { data: lidero }] = await Promise.all([
    // Quem atende mais de uma igreja escolhe qual está vendo.
    supabase.rpc("minhas_igrejas"),
    temCaixa ? supabase.from("notificacoes").select("id", { count: "exact", head: true }).is("lida_em", null) : Promise.resolve({ count: 0 }),
    // A aba Escalas abre direto: líder no departamento dele; membro no primeiro ministério que acompanha.
    perfil.papel === "lider"
      ? supabase.from("departamento_lideres").select("departamento_id").eq("perfil_id", perfil.id).limit(1).maybeSingle()
      : soLeitura
        ? supabase.from("perfil_ministerios").select("departamento_id").eq("perfil_id", perfil.id).limit(1).maybeSingle()
        : Promise.resolve({ data: null }),
    // Menu "Classes": master sempre; ancionato e líderes quando o departamento usa classes; professores.
    supabase.from("classes_config").select("departamento_id"),
    supabase.from("classe_professores").select("classe_id", { count: "exact", head: true }).eq("perfil_id", perfil.id),
    perfil.papel === "lider" ? supabase.from("departamento_lideres").select("departamento_id").eq("perfil_id", perfil.id) : Promise.resolve({ data: [] }),
  ]);
  const depsComClasses = new Set((comClasses ?? []).map((c) => c.departamento_id as string));
  // Classes: só o líder dos Adolescentes, os professores e o master.
  const verClasses = perfil.master || !!daAula || (lidero ?? []).some((l) => depsComClasses.has(l.departamento_id as string));
  // O master já tem o painel /master (com link para a gestão da igreja); a aba Igreja fica para os outros anciãos.
  const gestao = ehLideranca(perfil) && !perfil.master;
  const minhasIgrejas = (igrejas ?? []) as { id: string; nome: string; atual: boolean }[];
  const escalas = primeiro ? `/escalas/d/${primeiro.departamento_id}` : undefined;

  return (
    <div className="min-h-screen pb-[calc(5rem+env(safe-area-inset-bottom))] sm:pb-0">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5">
          <Link href="/" className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icones/icone-192.png" alt="" width={32} height={32} className="h-8 w-8 rounded-lg" />
            <span className="text-[17px] font-bold tracking-tight text-slate-900">
              <span className="text-indigo-700">7</span>Líder
            </span>
          </Link>
          <NavTopo gestao={gestao} escalas={escalas} classes={verClasses} />
          <div className="flex items-center gap-3">
            {minhasIgrejas.length > 1 && <SeletorIgreja igrejas={minhasIgrejas} />}
            {temCaixa && (
              <Link
                href="/notificacoes"
                className="relative rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-indigo-700"
                title="Notificações"
                aria-label={naoLidas ? `Notificações: ${naoLidas} novas` : "Notificações"}
              >
                <Bell size={20} />
                {!!naoLidas && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] leading-4 font-semibold text-white ring-2 ring-white">
                    {naoLidas > 99 ? "99+" : naoLidas}
                  </span>
                )}
              </Link>
            )}
            {perfil.master && (
              <Link href="/master" className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-indigo-700" title="Painel master" aria-label="Painel master">
                <ShieldCheck size={20} />
              </Link>
            )}
            <Link
              href="/conta"
              className="flex items-center gap-2 rounded-full py-1 pr-1 pl-1 text-sm text-slate-600 hover:bg-slate-100 md:pr-3"
              title="Minha conta"
            >
              <Avatar nome={perfil.nome} foto={perfil.foto_url} tamanho={32} />
              <span className="hidden md:inline">{perfil.nome}</span>
            </Link>
          </div>
        </div>
      </header>
      <AtivarNotificacoes modo="aviso" />
      <MarcarAppInstalado />
      <Suspense>
        <LembrarPagina />
      </Suspense>

      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>

      {!soLeitura && <BotaoNova />}

      {/* Navegação inferior no celular */}
      <NavInferior gestao={gestao} escalas={escalas} classes={verClasses} />
    </div>
  );
}
