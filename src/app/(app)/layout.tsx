import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Suspense } from "react";
import { Bell, ShieldCheck } from "lucide-react";
import { AtivarNotificacoes } from "@/components/ativar-notificacoes";
import { LembrarPagina } from "@/components/lembrar-pagina";
import { BotaoNova } from "@/components/botao-nova";
import { NavInferior, NavTopo } from "@/components/navegacao";
import { SeletorIgreja } from "@/components/seletor-igreja";
import { exigirPerfil } from "@/lib/sessao";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const { supabase, perfil } = await exigirPerfil();
  // Contador de "Novidades": cadastradas por outros desde a última visita.
  const { count: novidades } = await supabase
    .from("programacoes")
    .select("id", { count: "exact", head: true })
    .gt("created_at", perfil.novidades_vistas_em)
    .neq("criado_por", perfil.id)
    .not("criado_por", "is", null);
  // Quem atende mais de uma igreja escolhe qual está vendo.
  const { data: igrejas } = await supabase.rpc("minhas_igrejas");
  const minhasIgrejas = (igrejas ?? []) as { id: string; nome: string; atual: boolean }[];
  const soLeitura = perfil.papel === "membro";
  // Sininho: caixa de notificações para anciãos/pastor e o master.
  const temCaixa = perfil.master || perfil.papel === "anciao" || perfil.papel === "pastor";
  const { count: naoLidas } = temCaixa
    ? await supabase.from("notificacoes").select("id", { count: "exact", head: true }).is("lida_em", null)
    : { count: 0 };
  // Membro: a aba Escalas abre direto no primeiro ministério que ele marcou.
  const { data: primeiro } = soLeitura
    ? await supabase.from("perfil_ministerios").select("departamento_id").eq("perfil_id", perfil.id).limit(1).maybeSingle()
    : { data: null };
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
          <NavTopo novidades={novidades ?? 0} soLeitura={soLeitura} escalas={escalas} />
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
      <Suspense>
        <LembrarPagina />
      </Suspense>

      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>

      {!soLeitura && <BotaoNova />}

      {/* Navegação inferior no celular */}
      <NavInferior novidades={novidades ?? 0} soLeitura={soLeitura} escalas={escalas} />
    </div>
  );
}
