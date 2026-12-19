import { notFound, redirect } from "next/navigation";
import { listarDepartamentos } from "@/lib/consultas";
import { DeslizarMes } from "@/components/deslizar-mes";
import { CabecalhoMes, Moldura } from "@/components/moldura";
import { modeloPadrao, montarPrograma, PRIMEIRO_SABADO, primeiroSabado, type EtapaCulto, type PessoaNaEtapa } from "@/lib/culto";
import { addMonths, format, parseISO } from "date-fns";
import { dataLonga, hojeISO, maiuscula } from "@/lib/datas";
import { ultimoDiaDoMes } from "@/lib/resumo";
import { exigirPerfil } from "@/lib/sessao";
import { GradeCulto } from "./grade-culto";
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

  // Sábados do mês com alguém já escalado (ponto no calendário).
  const mes = data.slice(0, 7);
  const [{ data: diasMes }, { data: pregMes }] = await Promise.all([
    supabase
      .from("escala_dias")
      .select("data, pessoas:escala_dia_pessoas(id)")
      .gte("data", `${mes}-01`)
      .lte("data", ultimoDiaDoMes(mes)),
    supabase
      .from("escala_pregacao")
      .select("data")
      .eq("culto", "sabado_manha")
      .not("pregador_nome", "is", null)
      .gte("data", `${mes}-01`)
      .lte("data", ultimoDiaDoMes(mes)),
  ]);
  const comEscala = new Set<string>([
    ...((diasMes ?? []) as unknown as { data: string; pessoas: { id: string }[] }[])
      .filter((d) => d.pessoas.length)
      .map((d) => d.data),
    ...(pregMes ?? []).map((p) => p.data as string),
  ]);
  const vizinho = (passo: number) => format(addMonths(parseISO(`${mes}-01`), passo), "yyyy-MM");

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
  // Todas as etapas do programa; cada uma mostra quem os líderes já escalaram.
  const etapas = montarPrograma(modelo?.itens?.length ? modelo.itens : modeloPadrao(departamentos), {
    escalas,
    nomeDepartamento: new Map(departamentos.map((d) => [d.id, d.nome])),
    pregador: pregacao?.pregador_nome ? { nome: pregacao.pregador_nome, tema: pregacao.tema } : null,
  });

  return (
    <div className="space-y-4 lg:grid lg:grid-cols-[1fr_24rem] lg:items-start lg:gap-5 lg:space-y-0">
      <Moldura lateral={null}>
        <CabecalhoMes
          mes={mes}
          link={(m) => `/culto/${primeiroSabado(m)}`}
          direita={<span className="text-sm text-slate-500">Culto</span>}
        />
        <DeslizarMes
          mes={mes}
          anterior={`/culto/${primeiroSabado(vizinho(-1))}`}
          proximo={`/culto/${primeiroSabado(vizinho(1))}`}
        >
          <GradeCulto mes={mes} hoje={hojeISO()} selecionado={data} comEscala={comEscala} />
        </DeslizarMes>
      </Moldura>

      <section className="space-y-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{maiuscula(dataLonga(data))}</p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Culto de sábado</h1>
          <p className="text-sm text-slate-500">Toque numa etapa para ver quem participa.</p>
        </div>
        <LinhaDoCulto etapas={etapas} />
      </section>
    </div>
  );
}
