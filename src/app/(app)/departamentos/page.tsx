import { redirect } from "next/navigation";
import { Trash2 } from "lucide-react";
import { AlterarLideranca } from "@/components/alterar-lideranca";
import { Avatar } from "@/components/avatar";
import { BotaoConfirmar } from "@/components/botao-confirmar";
import { Sigla } from "@/components/sigla";
import { listarDepartamentos, listarPerfis } from "@/lib/consultas";
import { ehLideranca, MAX_LIDERES } from "@/lib/permissoes";
import { exigirPerfil } from "@/lib/sessao";
import type { Departamento, Perfil } from "@/lib/tipos";
import { aprovarAnciao, excluirDepartamento, removerAcesso, removerLider } from "../acoes";
import { LinkEntrada } from "./link-entrada";
import { ConvidarLider } from "./convidar-lider";
import { EditarDepartamento, NovoDepartamento } from "./form-departamento";
import { URL_SITE } from "@/lib/url";

function Cartao({ d, todos, podeGerir }: { d: Departamento; todos: Perfil[]; podeGerir: boolean }) {
  const responsavel = todos.find((x) => x.id === d.anciao_id);
  const lideres = d.lideres ?? [];
  const ancionato = todos.filter((p) => ehLideranca(p)).map((p) => ({ id: p.id, rotulo: p.nome }));

  return (
    <li className="cartao space-y-3">
      <div className="flex items-center gap-2">
        <Sigla d={d} />
        <h2 className="font-semibold">{d.nome}</h2>
      </div>

      <dl className="grid gap-1 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-3">
        <dt className="text-slate-500">Responsável</dt>
        <dd>{responsavel?.nome ?? "—"}</dd>
        <dt className="text-slate-500">{lideres.length > 1 ? "Líderes" : "Líder"}</dt>
        <dd>
          {lideres.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {lideres.map((l) => (
                <li key={l.perfil_id} className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5">
                  {l.perfil?.nome ?? "—"}
                  <span className="text-xs text-emerald-700" title="Tem acesso ao sistema">✓ acesso</span>
                  {podeGerir && (
                    <form action={removerLider}>
                      <input type="hidden" name="departamento_id" value={d.id} />
                      <input type="hidden" name="perfil_id" value={l.perfil_id} />
                      <BotaoConfirmar
                        mensagem={`Tirar ${l.perfil?.nome ?? "esta pessoa"} da liderança de ${d.nome}? Ela continua podendo ver a agenda.`}
                        className="text-xs text-red-600 hover:underline"
                      >
                        remover
                      </BotaoConfirmar>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          ) : d.lider_nome ? (
            <span>
              {d.lider_nome} <span className="text-xs text-amber-700">(ainda sem acesso)</span>
            </span>
          ) : (
            "—"
          )}
        </dd>
      </dl>

      {podeGerir && (
        <div className="flex flex-wrap items-start gap-2 border-t border-slate-100 pt-3">
          {lideres.length < MAX_LIDERES ? (
            <ConvidarLider
              departamentoId={d.id}
              departamento={d.nome}
              sugestao={lideres.length === 0 ? { nome: d.lider_nome, whatsapp: d.lider_whatsapp } : undefined}
            />
          ) : (
            <span className="self-center text-xs text-slate-500">2 líderes (máximo)</span>
          )}
          <EditarDepartamento d={d} ancionato={ancionato} />
          <form action={excluirDepartamento} className="ml-auto self-center">
            <input type="hidden" name="id" value={d.id} />
            <BotaoConfirmar
              mensagem={`Excluir ${d.nome}? As programações dele ficam sem departamento.`}
              rotulo={`Excluir ${d.nome}`}
              className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 size={18} />
            </BotaoConfirmar>
          </form>
        </div>
      )}
    </li>
  );
}

export default async function PaginaDepartamentos() {
  const { supabase, perfil } = await exigirPerfil();
  // "Igreja": gestão só para anciãos/pastor (líderes e participantes não precisam da lista).
  if (!ehLideranca(perfil)) redirect("/");
  const [departamentos, todos] = await Promise.all([listarDepartamentos(supabase), listarPerfis(supabase)]);
  const podeGerir = ehLideranca(perfil);
  const ancionato = todos.filter((p) => ehLideranca(p)).map((p) => ({ id: p.id, rotulo: p.nome }));
  const { data: igreja } = podeGerir ? await supabase.from("igrejas").select("id").single<{ id: string }>() : { data: null };
  const base = URL_SITE;
  // Quem entrou sozinho pelo link nos últimos 60 dias (para conferir).
  const limite = new Date(Date.now() - 60 * 86_400_000).toISOString();
  const entradas = todos
    .filter((p) => p.entrou_pelo_link_em && (p.entrou_pelo_link_em >= limite || p.pedido_anciao_em))
    .sort((a, b) => b.entrou_pelo_link_em!.localeCompare(a.entrou_pelo_link_em!));
  // Líderes e membros (ancião/pastor não se alteram por aqui).
  const equipe = todos.filter((p) => p.papel === "lider" || p.papel === "membro");
  // Ministérios que cada membro marcou (RLS: liderança vê os da igreja).
  const { data: ministerios } = podeGerir
    ? await supabase.from("perfil_ministerios").select("perfil_id, departamento_id")
    : { data: [] };
  const ministeriosDe = (id: string) =>
    (ministerios ?? [])
      .filter((m) => m.perfil_id === id)
      .map((m) => departamentos.find((d) => d.id === m.departamento_id)?.nome)
      .filter(Boolean)
      .join(", ");
  const depsDe = (id: string) => departamentos.filter((d) => d.lideres?.some((l) => l.perfil_id === id)).map((d) => d.nome);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold">Igreja</h1>
          <p className="text-sm text-slate-500">
            {podeGerir
              ? "Link de entrada, quem tem acesso e os departamentos da igreja."
              : "Quem acompanha e quem lidera cada departamento."}
          </p>
        </div>
      </div>

      {podeGerir && igreja && <LinkEntrada link={`${base}/entrar?igreja=${igreja.id}`} />}

      {podeGerir && entradas.length > 0 && (
        <section id="entradas" className="cartao scroll-mt-20 space-y-2">
          <h2 className="font-semibold">Entraram pelo link</h2>
          <p className="text-xs text-slate-500">Confira se conhece cada pessoa. Se não conhecer alguém, remova o acesso.</p>
          <ul className="divide-y divide-slate-100">
            {entradas.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <span className="font-medium">{p.nome}</span>
                {p.pedido_anciao_em ? (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">pediu acesso de ancião</span>
                ) : p.papel === "membro" ? (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">membro · só vê</span>
                ) : p.papel !== "lider" ? (
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-800">ancião</span>
                ) : (
                  <span className="text-slate-500">{depsDe(p.id).join(", ") || "sem departamento"}</span>
                )}
                <span className="text-xs text-slate-400">
                  {new Date(p.entrou_pelo_link_em!).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} · {p.email}
                </span>
                {p.pedido_anciao_em && (
                  <form action={aprovarAnciao} className="ml-auto">
                    <input type="hidden" name="perfil_id" value={p.id} />
                    <BotaoConfirmar
                      mensagem={`Dar acesso de ancião para ${p.nome}? Ancião pode tudo na igreja (programações, departamentos, escalas).`}
                      className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700"
                    >
                      Aprovar como ancião
                    </BotaoConfirmar>
                  </form>
                )}
                <form action={removerAcesso} className={p.pedido_anciao_em ? "" : "ml-auto"}>
                  <input type="hidden" name="perfil_id" value={p.id} />
                  <BotaoConfirmar
                    mensagem={`Remover o acesso de ${p.nome}? A pessoa não consegue mais entrar no sistema.`}
                    className="text-xs font-medium text-red-600 hover:underline"
                  >
                    Remover acesso
                  </BotaoConfirmar>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {podeGerir && equipe.length > 0 && (
        <section id="liderancas" className="cartao scroll-mt-20 space-y-2">
          <h2 className="font-semibold">Líderes e membros com acesso</h2>
          <p className="text-xs text-slate-500">Use “Alterar” para trocar os departamentos de um líder ou deixá-lo só como membro.</p>
          <ul className="divide-y divide-slate-100">
            {equipe.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <Avatar nome={p.nome} foto={p.foto_url} tamanho={28} />
                <span className="font-medium">{p.nome}</span>
                {p.papel === "membro" ? (
                  <>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">membro · só vê</span>
                    {ministeriosDe(p.id) && <span className="text-slate-500">{ministeriosDe(p.id)}</span>}
                  </>
                ) : (
                  <span className="text-slate-500">{depsDe(p.id).join(", ") || "sem departamento"}</span>
                )}
                <span className="ml-auto has-[form]:ml-0 has-[form]:basis-full">
                  <AlterarLideranca
                    pessoa={{ id: p.id, nome: p.nome, papel: p.papel }}
                    atuais={departamentos.filter((d) => d.lideres?.some((l) => l.perfil_id === p.id)).map((d) => d.id)}
                    departamentos={departamentos.map((d) => ({
                      id: d.id,
                      nome: d.nome,
                      outros: (d.lideres ?? []).filter((l) => l.perfil_id !== p.id).map((l) => l.perfil?.nome ?? "?"),
                    }))}
                    papeis={["lider", "membro"]}
                  />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {podeGerir && <NovoDepartamento ancionato={ancionato} />}

      <ul className="grid gap-3 lg:grid-cols-2">
        {departamentos.map((d) => (
          <Cartao key={d.id} d={d} todos={todos} podeGerir={podeGerir} />
        ))}
      </ul>
    </div>
  );
}
