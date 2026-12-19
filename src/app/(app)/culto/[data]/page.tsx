import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { listarDepartamentos } from "@/lib/consultas";
import { modeloPadrao, montarPrograma, PRIMEIRO_SABADO, type EtapaCulto, type PessoaNaEtapa } from "@/lib/culto";
import { dataLonga, maiuscula, somarDias } from "@/lib/datas";
import { exigirPerfil } from "@/lib/sessao";
import { LinhaDoCulto } from "./linha-do-culto";

export const dynamic = "force-dynamic";

/** Programa do culto de um sábado: etapas em linha do tempo, com quem está em cada uma (das escalas). */
export default async function ProgramaDoCulto({ params }: { params: Promise<{ data: string }> }) {
  const { data } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) notFound();
  if (new Date(`${data}T12:00:00Z`).getUTCDay() !== 6 || data < PRIMEIRO_SABADO) redirect("/culto");
  const { supabase } = await exigirPerfil();

  const [departamentos, { data: modelo }, { data: dias }, { data: pregacao }] = await Promise.all([
    listarDepartamentos(supabase),
    supabase.from("culto_modelos").select("itens").maybeSingle<{ itens: EtapaCulto[] }>(),
    supabase
      .from("escala_dias")
      .select("departamento_id, pessoas:escala_dia_pessoas(funcao, ordem, membro:departamento_membros(nome, foto_url))")
      .eq("data", data),
    supabase
      .from("escala_pregacao")
      .select("pregador_nome, tema")
      .eq("data", data)
      .eq("culto", "sabado_manha")
      .maybeSingle<{ pregador_nome: string | null; tema: string | null }>(),
  ]);

  const escalas = new Map<string, PessoaNaEtapa[]>();
  type Dia = {
    departamento_id: string;
    pessoas: { funcao: string | null; ordem: number; membro: { nome: string; foto_url: string | null } | null }[];
  };
  for (const d of (dias ?? []) as unknown as Dia[]) {
    const pessoas = [...d.pessoas]
      .sort((a, b) => a.ordem - b.ordem)
      .flatMap((p) => (p.membro ? [{ nome: p.membro.nome, funcao: p.funcao, foto_url: p.membro.foto_url }] : []));
    escalas.set(d.departamento_id, [...(escalas.get(d.departamento_id) ?? []), ...pessoas]);
  }
  const anterior = somarDias(data, -7);
  // Só aparece o que os líderes já colocaram nas escalas.
  const etapas = montarPrograma(modelo?.itens?.length ? modelo.itens : modeloPadrao(departamentos), {
    escalas,
    nomeDepartamento: new Map(departamentos.map((d) => [d.id, d.nome])),
    pregador: pregacao?.pregador_nome ? { nome: pregacao.pregador_nome, tema: pregacao.tema } : null,
  });

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1">
            {anterior >= PRIMEIRO_SABADO ? (
              <Link
                href={`/culto/${anterior}`}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Sábado anterior"
              >
                <ChevronLeft size={20} />
              </Link>
            ) : (
              <span className="p-1 text-slate-200" aria-hidden>
                <ChevronLeft size={20} />
              </span>
            )}
            <p className="text-sm font-medium text-slate-600">{maiuscula(dataLonga(data))}</p>
            <Link
              href={`/culto/${somarDias(data, 7)}`}
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              aria-label="Próximo sábado"
            >
              <ChevronRight size={20} />
            </Link>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Culto de sábado</h1>
          <p className="text-sm text-slate-500">Toque numa etapa para ver quem participa.</p>
        </div>
      </div>
      {etapas.some((e) => e.pessoas.length) ? (
        <LinhaDoCulto etapas={etapas.filter((e) => e.pessoas.length)} />
      ) : (
        <p className="cartao text-sm text-slate-600">
          Ainda não há escalas para este sábado. Quando os líderes montarem as escalas (Música, Escola Sabatina, pregação…), as
          etapas aparecem aqui.
        </p>
      )}
    </div>
  );
}
