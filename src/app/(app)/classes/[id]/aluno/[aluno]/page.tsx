import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { X } from "lucide-react";
import { BotaoConfirmar } from "@/components/botao-confirmar";
import { Voltar } from "@/components/voltar";
import { removerPonto } from "../../../../acoes";
import { nivelDe, ROTULO_PONTO } from "@/lib/classes";
import { carregarClasses } from "@/lib/consultas";
import { dataCurta, hojeISO } from "@/lib/datas";
import { exigirPerfil } from "@/lib/sessao";
import type { Aluno, PontoAluno } from "@/lib/tipos";

export const metadata: Metadata = { title: "Extrato do aluno · 7Líder" };

export default async function ExtratoAluno({ params }: { params: Promise<{ id: string; aluno: string }> }) {
  const { id, aluno: alunoId } = await params;
  const { supabase, perfil } = await exigirPerfil();
  const { configs, minhas } = await carregarClasses(supabase, perfil);
  const classe = minhas.find((c) => c.id === id);
  if (!classe) notFound();
  const config = configs.find((c) => c.departamento_id === classe.departamento_id);
  const ano = hojeISO().slice(0, 4);
  const [{ data: aluno }, { data: pontos }] = await Promise.all([
    supabase.from("alunos").select("*").eq("id", alunoId).maybeSingle<Aluno>(),
    supabase
      .from("pontos_alunos")
      .select("*")
      .eq("aluno_id", alunoId)
      .gte("data", `${ano}-01-01`)
      .lte("data", `${ano}-12-31`)
      .order("data", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<PontoAluno[]>(),
  ]);
  if (!aluno) notFound();
  const lista = pontos ?? [];
  const total = lista.reduce((s, p) => s + p.pontos, 0);
  const nivel = nivelDe(total, config?.niveis ?? []);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Voltar href={`/classes/${id}?aba=ranking`} rotulo={classe.nome} />
      <div>
        <h1 className="text-xl font-bold">{aluno.nome}</h1>
        <p className="text-sm text-slate-600">
          <b className="text-indigo-700">{total} pts</b> em {ano} · Nível {nivel.numero} · {nivel.nome}
          {nivel.proximo && ` · faltam ${nivel.faltam} para ${nivel.proximo.nome}`}
        </p>
      </div>
      <ul className="cartao divide-y divide-slate-100 p-0">
        {lista.map((p) => (
          <li key={p.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            <span className="w-20 shrink-0 text-xs text-slate-500">{dataCurta(p.data)}</span>
            <span className="min-w-0 flex-1 truncate text-slate-800">{p.tipo === "avulso" ? (p.motivo ?? "Pontos") : ROTULO_PONTO[p.tipo]}</span>
            <span className={`font-semibold ${p.pontos < 0 ? "text-red-600" : "text-emerald-700"}`}>
              {p.pontos > 0 ? "+" : ""}
              {p.pontos}
            </span>
            <form action={removerPonto}>
              <input type="hidden" name="id" value={p.id} />
              <BotaoConfirmar mensagem="Apagar este lançamento?" rotulo="Apagar lançamento" className="rounded p-1 text-slate-300 hover:text-red-600">
                <X size={14} />
              </BotaoConfirmar>
            </form>
          </li>
        ))}
        {!lista.length && <li className="px-4 py-4 text-sm text-slate-500">Nenhum ponto neste ano.</li>}
      </ul>
    </div>
  );
}
