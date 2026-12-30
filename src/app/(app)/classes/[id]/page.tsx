import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { Voltar } from "@/components/voltar";
import { editarAluno } from "../../acoes";
import { nivelDe, ranking } from "@/lib/classes";
import { carregarClasses } from "@/lib/consultas";
import { dataLonga, hojeISO, maiuscula } from "@/lib/datas";
import { exigirPerfil } from "@/lib/sessao";
import type { Aluno, ClassesConfig } from "@/lib/tipos";
import { AdicionarAlunos } from "./adicionar-alunos";
import { Chamada } from "./chamada";
import { LancarPontos } from "./lancar-pontos";

export const metadata: Metadata = { title: "Classe · 7Líder" };

const ABAS = [
  ["chamada", "Chamada"],
  ["ranking", "Ranking"],
  ["pontos", "Lançar pontos"],
  ["alunos", "Alunos"],
] as const;

export default async function PaginaClasse({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string; data?: string }>;
}) {
  const { id } = await params;
  const { aba: abaPedida, data: dataPedida } = await searchParams;
  const { supabase, perfil } = await exigirPerfil();
  const { configs, minhas } = await carregarClasses(supabase, perfil);
  const classe = minhas.find((c) => c.id === id);
  if (!classe) notFound();
  const config = configs.find((c) => c.departamento_id === classe.departamento_id) as ClassesConfig;
  const aba = ABAS.some(([k]) => k === abaPedida) ? abaPedida! : "chamada";
  const hoje = hojeISO();
  const data = /^\d{4}-\d{2}-\d{2}$/.test(dataPedida ?? "") ? dataPedida! : hoje;
  const ano = hoje.slice(0, 4);

  const [{ data: alunosDb }, { data: pontosAno }, { data: doDia }] = await Promise.all([
    supabase.from("alunos").select("*").eq("classe_id", id).order("nome").returns<Aluno[]>(),
    supabase.from("pontos_alunos").select("aluno_id, pontos").gte("data", `${ano}-01-01`).lte("data", `${ano}-12-31`),
    supabase.from("pontos_alunos").select("aluno_id, tipo").eq("classe_id", id).eq("data", data).neq("tipo", "avulso"),
  ]);
  const alunos = alunosDb ?? [];
  const ativos = alunos.filter((a) => a.ativo);
  const total = new Map<string, number>();
  for (const p of pontosAno ?? []) total.set(p.aluno_id, (total.get(p.aluno_id) ?? 0) + p.pontos);
  const marcados: Record<string, string[]> = {};
  for (const p of doDia ?? []) (marcados[p.aluno_id] ??= []).push(p.tipo);
  const outrasClasses = minhas.filter((c) => c.departamento_id === classe.departamento_id && c.id !== id);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Voltar href="/classes" rotulo="Classes" />
      <h1 className="text-xl font-bold">{classe.nome}</h1>

      <nav className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Abas da classe">
        {ABAS.map(([k, rotulo]) => (
          <Link
            key={k}
            href={`?aba=${k}`}
            className={`shrink-0 rounded-lg border px-3 py-2 text-sm whitespace-nowrap ${
              aba === k ? "border-indigo-600 bg-indigo-50 font-semibold text-indigo-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {rotulo}
          </Link>
        ))}
      </nav>

      {aba === "chamada" && (
        <>
          <p className="text-sm text-slate-600">{maiuscula(dataLonga(data))}</p>
          <Chamada
            key={data}
            classeId={id}
            data={data}
            alunos={ativos}
            marcados={marcados}
            pontos={{ presenca: config.pontos_presenca, biblia: config.pontos_biblia, visitante: config.pontos_visitante }}
          />
        </>
      )}

      {aba === "ranking" && (
        <ul className="cartao divide-y divide-slate-100 p-0">
          {ranking(ativos.map((a) => ({ id: a.id, nome: a.nome, pontos: total.get(a.id) ?? 0 }))).map((a) => {
            const nivel = nivelDe(a.pontos, config.niveis);
            return (
              <li key={a.id}>
                <Link href={`/classes/${id}/aluno/${a.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                  <span className="w-7 text-center text-sm font-bold text-slate-400">{a.posicao}º</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-slate-900">{a.nome}</span>
                    <span className="block text-xs text-slate-500">
                      Nível {nivel.numero} · {nivel.nome}
                      {nivel.proximo && ` · faltam ${nivel.faltam} para ${nivel.proximo.nome}`}
                    </span>
                  </span>
                  <span className="text-right text-sm font-semibold text-indigo-700">{a.pontos} pts</span>
                  <ChevronRight size={16} className="text-slate-300" />
                </Link>
              </li>
            );
          })}
          {!ativos.length && <li className="px-4 py-4 text-sm text-slate-500">Nenhum aluno ainda.</li>}
        </ul>
      )}

      {aba === "pontos" && <LancarPontos classeId={id} hoje={hoje} alunos={ativos} />}

      {aba === "alunos" && (
        <div className="space-y-3">
          <AdicionarAlunos classeId={id} />
          <ul className="cartao divide-y divide-slate-100 p-0">
            {alunos.map((a) => (
              <li key={a.id} className={`px-4 py-2.5 ${a.ativo ? "" : "opacity-60"}`}>
                <details>
                  <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-900">{a.nome}</span>
                    {!a.ativo && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">afastado</span>}
                    <span className="text-xs text-indigo-700">Editar</span>
                  </summary>
                  <div className="mt-2 space-y-2">
                    <form action={editarAluno} className="flex gap-2">
                      <input type="hidden" name="id" value={a.id} />
                      <input className="campo flex-1" name="nome" defaultValue={a.nome} maxLength={80} aria-label="Nome" />
                      <button className="botao shrink-0 px-3">Salvar</button>
                    </form>
                    {outrasClasses.length > 0 && (
                      <form action={editarAluno} className="flex gap-2">
                        <input type="hidden" name="id" value={a.id} />
                        <select className="campo flex-1" name="classe_id" defaultValue="" required aria-label="Transferir para">
                          <option value="" disabled>
                            Transferir para…
                          </option>
                          {outrasClasses.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nome}
                            </option>
                          ))}
                        </select>
                        <button className="shrink-0 rounded-lg border border-slate-200 px-3 text-sm text-slate-700 hover:bg-slate-50">Transferir</button>
                      </form>
                    )}
                    <form action={editarAluno}>
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="ativo" value={a.ativo ? "false" : "true"} />
                      <button className="text-xs text-slate-500 hover:text-red-600 hover:underline">
                        {a.ativo ? "Marcar como afastado (sai da chamada e do ranking, guarda os pontos)" : "Voltar a participar"}
                      </button>
                    </form>
                  </div>
                </details>
              </li>
            ))}
            {!alunos.length && <li className="px-4 py-4 text-sm text-slate-500">Nenhum aluno ainda.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
