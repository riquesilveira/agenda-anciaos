import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bell, Church, ShieldCheck, Smartphone, Users, UserRound } from "lucide-react";
import { AlterarLideranca, type DepartamentoParaLideranca } from "@/components/alterar-lideranca";
import { Avatar } from "@/components/avatar";
import { exigirPerfil } from "@/lib/sessao";
import { supabaseAdmin } from "@/lib/supabase/servidor";
import type { Papel } from "@/lib/tipos";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Painel master · 7Líder",
  robots: { index: false, follow: false },
};

const PAPEIS: Record<Papel, { rotulo: string; classe: string }> = {
  pastor: { rotulo: "Pastor", classe: "bg-violet-100 text-violet-800" },
  anciao: { rotulo: "Ancião", classe: "bg-indigo-100 text-indigo-800" },
  lider: { rotulo: "Líder", classe: "bg-emerald-100 text-emerald-800" },
  membro: { rotulo: "Membro", classe: "bg-slate-100 text-slate-700" },
};

type Linha = {
  id: string;
  igreja_id: string;
  nome: string;
  papel: Papel;
  email: string;
  whatsapp: string | null;
  foto_url: string | null;
  entrou_pelo_link_em: string | null;
  pedido_anciao_em: string | null;
  created_at: string;
  app_instalado_em: string | null;
  app_usado_em: string | null;
};

const dataCurta = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "2-digit",
        year: "2-digit",
      })
    : "—";

/** Todas as contas do auth (paginado; poucas centenas por enquanto). */
async function contasDoAuth(db: ReturnType<typeof supabaseAdmin>) {
  const contas = new Map<string, { ultimo: string | null; google: boolean }>();
  for (let pagina = 1; pagina <= 20; pagina++) {
    const { data, error } = await db.auth.admin.listUsers({
      page: pagina,
      perPage: 1000,
    });
    if (error || !data) break;
    for (const u of data.users) {
      const provedores = (u.app_metadata?.providers as string[] | undefined) ?? [u.app_metadata?.provider as string];
      contas.set(u.id, {
        ultimo: u.last_sign_in_at ?? null,
        google: provedores.includes("google"),
      });
    }
    if (data.users.length < 1000) break;
  }
  return contas;
}

/**
 * Painel master: todo mundo que tem acesso, em todas as igrejas. Só para quem
 * tem perfis.master (o dono do 7Líder). Usa service role porque atravessa as
 * igrejas; a permissão é conferida pela sessão antes de qualquer consulta.
 */
export default async function PainelMaster({ searchParams }: { searchParams: Promise<{ igreja?: string; papel?: string }> }) {
  const { perfil } = await exigirPerfil();
  if (!perfil.master) notFound();
  const filtro = await searchParams;

  const db = supabaseAdmin();
  const [
    { data: igrejas },
    { data: perfis },
    { data: lideres },
    { data: aparelhos },
    { data: equipes },
    { data: extras },
    contas,
  ] = await Promise.all([
    db.from("igrejas").select("id, nome, distrito").order("nome"),
    db
      .from("perfis")
      .select("id, igreja_id, nome, papel, email, whatsapp, foto_url, entrou_pelo_link_em, pedido_anciao_em, created_at, app_instalado_em, app_usado_em")
      .order("created_at", { ascending: false })
      .returns<Linha[]>(),
    db.from("departamento_lideres").select("perfil_id, departamento_id, departamento:departamentos(nome)"),
    db.from("push_inscricoes").select("perfil_id"),
    db
      .from("departamento_membros")
      .select("id, ativo, lembretes_ativos_em, departamento:departamentos(igreja_id)")
      .eq("ativo", true),
    db.from("perfil_igrejas").select("perfil_id, igreja_id"),
    contasDoAuth(db),
  ]);
  const { data: todosDeps } = await db.from("departamentos").select("id, nome, igreja_id").order("nome");
  const { data: ministerios } = await db.from("perfil_ministerios").select("perfil_id, departamento_id");

  const nomeIgreja = new Map((igrejas ?? []).map((i) => [i.id, i.nome as string]));
  const vinculos = (lideres ?? []) as unknown as { perfil_id: string; departamento_id: string; departamento: { nome: string } | null }[];
  const depsDe = new Map<string, string[]>();
  for (const l of vinculos) {
    if (!l.departamento) continue;
    depsDe.set(l.perfil_id, [...(depsDe.get(l.perfil_id) ?? []), l.departamento.nome]);
  }
  const nomePerfil = new Map((perfis ?? []).map((p) => [p.id, p.nome]));
  // Membros: ministérios que marcaram (aparecem no lugar dos departamentos que lideram).
  const nomeDep = new Map((todosDeps ?? []).map((d) => [d.id, d.nome as string]));
  for (const m of ministerios ?? []) {
    const nome = nomeDep.get(m.departamento_id);
    if (nome) depsDe.set(m.perfil_id, [...(depsDe.get(m.perfil_id) ?? []), nome]);
  }
  // Para o "Alterar": departamentos da igreja da pessoa, com os outros líderes de cada um.
  const departamentosPara = (pessoa: Linha): DepartamentoParaLideranca[] =>
    (todosDeps ?? [])
      .filter((d) => d.igreja_id === pessoa.igreja_id)
      .map((d) => ({
        id: d.id,
        nome: d.nome,
        outros: vinculos
          .filter((l) => l.departamento_id === d.id && l.perfil_id !== pessoa.id)
          .map((l) => nomePerfil.get(l.perfil_id) ?? "?"),
      }));
  const comPush = new Map<string, number>();
  for (const a of aparelhos ?? []) comPush.set(a.perfil_id, (comPush.get(a.perfil_id) ?? 0) + 1);
  const outrasIgrejas = new Map<string, string[]>();
  for (const x of extras ?? []) outrasIgrejas.set(x.perfil_id, [...(outrasIgrejas.get(x.perfil_id) ?? []), x.igreja_id]);
  const associados = (equipes ?? []) as unknown as {
    lembretes_ativos_em: string | null;
    departamento: { igreja_id: string } | null;
  }[];

  const todos = perfis ?? [];
  const lista = todos.filter(
    (p) =>
      (!filtro.igreja || p.igreja_id === filtro.igreja || outrasIgrejas.get(p.id)?.includes(filtro.igreja)) &&
      (!filtro.papel || p.papel === filtro.papel),
  );
  const ultimos30 = Date.now() - 30 * 24 * 3600 * 1000;
  const ativos = todos.filter((p) => {
    const u = contas.get(p.id)?.ultimo;
    return u && new Date(u).getTime() >= ultimos30;
  }).length;

  const link = (mudar: { igreja?: string | null; papel?: string | null }) => {
    const q = new URLSearchParams();
    const igreja = mudar.igreja === undefined ? filtro.igreja : mudar.igreja;
    const papel = mudar.papel === undefined ? filtro.papel : mudar.papel;
    if (igreja) q.set("igreja", igreja);
    if (papel) q.set("papel", papel);
    const s = q.toString();
    return s ? `/master?${s}` : "/master";
  };
  const chip = (ativo: boolean) =>
    `rounded-full px-3 py-1 text-xs font-medium transition-colors ${
      ativo ? "bg-indigo-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
    }`;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-indigo-100 p-2 text-indigo-700">
          <ShieldCheck size={22} />
        </span>
        <div>
          <h1 className="text-lg font-semibold">Painel master</h1>
          <p className="text-sm text-slate-500">
            Todas as pessoas com acesso ao 7Líder, em todas as igrejas. Só você vê esta página.
          </p>
          <Link href="/departamentos" className="text-sm text-indigo-700 hover:underline">
            Departamentos e link de entrada da igreja
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            icone: UserRound,
            rotulo: "Com login",
            valor: todos.length,
            sub: `${ativos} entraram nos últimos 30 dias`,
          },
          {
            icone: Church,
            rotulo: "Igrejas",
            valor: igrejas?.length ?? 0,
            sub: "cadastradas",
          },
          {
            icone: Users,
            rotulo: "Associados nas equipes",
            valor: associados.length,
            sub: `${associados.filter((a) => a.lembretes_ativos_em).length} com lembretes ativos`,
          },
          {
            icone: Smartphone,
            rotulo: "Com o app instalado",
            valor: todos.filter((p) => p.app_instalado_em).length,
            sub: `${comPush.size} com notificações`,
          },
        ].map(({ icone: Icone, rotulo, valor, sub }) => (
          <div key={rotulo} className="cartao space-y-1">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Icone size={14} /> {rotulo}
            </p>
            <p className="text-2xl font-bold text-slate-900">{valor}</p>
            <p className="text-xs text-slate-500">{sub}</p>
          </div>
        ))}
      </div>

      <section className="cartao overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">Igreja</th>
              <th className="px-2 py-2 text-right font-medium sm:px-3">
                <span className="sm:hidden">Anc.</span>
                <span className="hidden sm:inline">Pastor/Ancião</span>
              </th>
              <th className="px-2 py-2 text-right font-medium sm:px-3">Líderes</th>
              <th className="px-2 py-2 text-right font-medium sm:px-3">Membros</th>
              <th className="px-4 py-2 text-right font-medium">
                <span className="sm:hidden">Equipes</span>
                <span className="hidden sm:inline">Associados</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(igrejas ?? []).map((i) => {
              const daqui = todos.filter((p) => p.igreja_id === i.id);
              return (
                <tr key={i.id}>
                  <td className="px-4 py-2">
                    <Link href={link({ igreja: i.id })} className="font-medium text-indigo-700 hover:underline">
                      {i.nome}
                    </Link>
                    {i.distrito && <span className="ml-1.5 hidden text-xs text-slate-400 sm:inline">distrito {i.distrito}</span>}
                  </td>
                  <td className="px-2 py-2 text-right sm:px-3">
                    {daqui.filter((p) => p.papel === "anciao" || p.papel === "pastor").length}
                  </td>
                  <td className="px-2 py-2 text-right sm:px-3">{daqui.filter((p) => p.papel === "lider").length}</td>
                  <td className="px-2 py-2 text-right sm:px-3">{daqui.filter((p) => p.papel === "membro").length}</td>
                  <td className="px-4 py-2 text-right">{associados.filter((a) => a.departamento?.igreja_id === i.id).length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          <Link href={link({ igreja: null })} className={chip(!filtro.igreja)}>
            Todas as igrejas
          </Link>
          {(igrejas ?? []).map((i) => (
            <Link key={i.id} href={link({ igreja: i.id })} className={chip(filtro.igreja === i.id)}>
              {i.nome}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Link href={link({ papel: null })} className={chip(!filtro.papel)}>
            Todos os papéis
          </Link>
          {(Object.keys(PAPEIS) as Papel[]).map((p) => (
            <Link key={p} href={link({ papel: p })} className={chip(filtro.papel === p)}>
              {PAPEIS[p].rotulo}
            </Link>
          ))}
        </div>
      </div>

      <section className="cartao p-0">
        <p className="border-b border-slate-100 px-4 py-2.5 text-xs text-slate-500">
          {lista.length} {lista.length === 1 ? "pessoa" : "pessoas"} · mais recentes primeiro
        </p>
        <ul className="divide-y divide-slate-100">
          {lista.map((p) => {
            const conta = contas.get(p.id);
            const deps = depsDe.get(p.id) ?? [];
            const outras = (outrasIgrejas.get(p.id) ?? []).filter((x) => x !== p.igreja_id);
            return (
              <li key={p.id} className="flex flex-wrap gap-3 px-4 py-3">
                <Avatar nome={p.nome} foto={p.foto_url} tamanho={40} />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium text-slate-900">{p.nome}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${PAPEIS[p.papel]?.classe ?? ""}`}>
                      {PAPEIS[p.papel]?.rotulo ?? p.papel}
                    </span>
                    {p.pedido_anciao_em && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                        pediu ancião
                      </span>
                    )}
                    {p.app_instalado_em && (
                      <span
                        className="flex items-center gap-0.5 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-800"
                        title={`App instalado desde ${dataCurta(p.app_instalado_em)}; último uso ${dataCurta(p.app_usado_em)}`}
                      >
                        <Smartphone size={12} /> app
                      </span>
                    )}
                    {comPush.has(p.id) && (
                      <span className="flex items-center gap-0.5 text-[11px] text-emerald-700" title="Notificações ativas">
                        <Bell size={12} /> {comPush.get(p.id)}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-slate-500">
                    {p.email}
                    {p.whatsapp ? ` · ${p.whatsapp}` : ""}
                  </p>
                  <p className="text-xs text-slate-600">
                    {nomeIgreja.get(p.igreja_id) ?? "—"}
                    {outras.length > 0 && ` + ${outras.map((x) => nomeIgreja.get(x)).join(", ")}`}
                    {deps.length > 0 && <span className="text-slate-400"> · {deps.join(", ")}</span>}
                  </p>
                </div>
                <div className="shrink-0 text-right text-[11px] leading-5 text-slate-500">
                  <p>
                    Cadastro <b className="font-medium text-slate-700">{dataCurta(p.created_at)}</b>
                  </p>
                  <p>
                    Último acesso <b className="font-medium text-slate-700">{dataCurta(conta?.ultimo)}</b>
                  </p>
                  {p.app_usado_em && (
                    <p>
                      App <b className="font-medium text-slate-700">{dataCurta(p.app_usado_em)}</b>
                    </p>
                  )}
                  <p>
                    {p.entrou_pelo_link_em ? "pelo link" : "convidado"}
                    {conta?.google ? " · Google" : ""}
                  </p>
                </div>
                <div className="w-full pl-[52px]">
                  <AlterarLideranca
                    pessoa={{ id: p.id, nome: p.nome, papel: p.papel }}
                    atuais={vinculos.filter((l) => l.perfil_id === p.id).map((l) => l.departamento_id)}
                    departamentos={departamentosPara(p)}
                    papeis={["lider", "membro", "anciao", "pastor"]}
                  />
                </div>
              </li>
            );
          })}
          {!lista.length && <li className="px-4 py-6 text-center text-sm text-slate-500">Ninguém com esse filtro.</li>}
        </ul>
      </section>
    </div>
  );
}
