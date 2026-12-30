import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, GraduationCap, Settings2 } from "lucide-react";
import { ativarClasses, criarClasse, salvarClasse } from "../acoes";
import { carregarClasses, listarPerfis } from "@/lib/consultas";
import { ehLideranca } from "@/lib/permissoes";
import { ehDepartamentoDeClasses } from "@/lib/classes";
import { exigirPerfil } from "@/lib/sessao";

export const metadata: Metadata = { title: "Classes · 7Líder" };

export default async function PaginaClasses() {
  const { supabase, perfil } = await exigirPerfil();
  const [{ configs, minhas, departamentos, coordena }, perfis, { data: alunos }] = await Promise.all([
    carregarClasses(supabase, perfil),
    listarPerfis(supabase),
    supabase.from("alunos").select("classe_id").eq("ativo", true),
  ]);
  const nomePerfil = new Map(perfis.map((p) => [p.id, p.nome]));
  const nomeDep = new Map(departamentos.map((d) => [d.id, d.nome]));
  const quantos = new Map<string, number>();
  for (const a of alunos ?? []) quantos.set(a.classe_id, (quantos.get(a.classe_id) ?? 0) + 1);
  // Departamentos com classes que a pessoa vê: os que coordena e os das classes em que é professora.
  const deps = configs.filter((c) => coordena(c.departamento_id) || minhas.some((m) => m.departamento_id === c.departamento_id));
  const semClasses = departamentos.filter((d) => ehDepartamentoDeClasses(d.nome) && !configs.some((c) => c.departamento_id === d.id));
  const candidatos = perfis.filter((p) => p.igreja_id === perfil.igreja_id);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-indigo-100 p-2 text-indigo-700">
          <GraduationCap size={22} />
        </span>
        <div>
          <h1 className="text-lg font-semibold">Classes</h1>
          <p className="text-sm text-slate-500">Chamada, pontos, níveis e ranking dos alunos.</p>
        </div>
      </div>

      {!deps.length && (
        <section className="cartao text-sm text-slate-600">
          {ehLideranca(perfil) ? "As classes ainda não estão ativas nos Adolescentes." : "Você ainda não é professor de nenhuma classe."}
        </section>
      )}

      {deps.map((cfg) => {
        const daqui = minhas.filter((c) => c.departamento_id === cfg.departamento_id);
        const coord = coordena(cfg.departamento_id);
        return (
          <section key={cfg.departamento_id} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">{nomeDep.get(cfg.departamento_id) ?? "Departamento"}</h2>
              {coord && (
                <Link href={`/classes/config/${cfg.departamento_id}`} className="inline-flex items-center gap-1 text-sm text-indigo-700 hover:underline">
                  <Settings2 size={15} /> Pontuação e níveis
                </Link>
              )}
            </div>
            <ul className="cartao divide-y divide-slate-100 p-0">
              {daqui.map((c) => (
                <li key={c.id} className="px-4 py-3">
                  <Link href={`/classes/${c.id}`} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-slate-900">{c.nome}</span>
                      <span className="block truncate text-xs text-slate-500">
                        {quantos.get(c.id) ?? 0} alunos ·{" "}
                        {c.professores?.length ? c.professores.map((p) => nomePerfil.get(p.perfil_id) ?? "?").join(", ") : "sem professor"}
                      </span>
                    </span>
                    <ChevronRight size={18} className="text-slate-400" />
                  </Link>
                  {coord && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs text-indigo-700">Editar classe e professores</summary>
                      <form action={salvarClasse} className="mt-2 space-y-2">
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="professores_enviados" value="1" />
                        <input className="campo" name="nome" defaultValue={c.nome} maxLength={60} aria-label="Nome da classe" />
                        <p className="text-xs font-medium text-slate-600">Professores (precisam ter conta no 7Líder)</p>
                        <div className="grid max-h-56 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
                          {candidatos.map((p) => (
                            <label key={p.id} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-slate-50">
                              <input type="checkbox" name="professor" value={p.id} defaultChecked={c.professores?.some((x) => x.perfil_id === p.id)} />
                              {p.nome}
                            </label>
                          ))}
                        </div>
                        <button className="botao w-full py-2">Salvar</button>
                      </form>
                    </details>
                  )}
                </li>
              ))}
              {!daqui.length && <li className="px-4 py-4 text-sm text-slate-500">Nenhuma classe ainda.</li>}
            </ul>
            {coord && (
              <form action={criarClasse} className="flex gap-2">
                <input type="hidden" name="departamento_id" value={cfg.departamento_id} />
                <input className="campo flex-1" name="nome" placeholder="Nova classe (ex: Adolescentes 13-15)" maxLength={60} required />
                <button className="botao shrink-0 px-4">Criar</button>
              </form>
            )}
          </section>
        );
      })}

      {ehLideranca(perfil) && semClasses.length > 0 && (
        <section className="cartao space-y-2">
          <h2 className="text-sm font-semibold text-slate-900">Usar classes nos Adolescentes</h2>
          <p className="text-xs text-slate-500">Os líderes do departamento escolhido passam a criar classes e professores.</p>
          <form action={ativarClasses} className="flex gap-2">
            <select className="campo flex-1" name="departamento_id" required defaultValue="">
              <option value="" disabled>
                Escolha o departamento
              </option>
              {semClasses.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nome}
                </option>
              ))}
            </select>
            <button className="botao shrink-0 px-4">Ativar</button>
          </form>
        </section>
      )}
    </div>
  );
}
