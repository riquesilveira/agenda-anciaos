import Link from "next/link";
import { Pencil } from "lucide-react";
import { podeEditarCulto } from "@/lib/permissoes";
import { notFound, redirect } from "next/navigation";
import { listarDepartamentos } from "@/lib/consultas";
import {
  modeloPadrao,
  montarPrograma,
  diaDoCulto,
  etapasDoDia,
  horarioDoCulto,
  FUNCAO_MENSAGEM,
  PRIMEIRO_SABADO,
  primeiroSabado,
  proximoCulto,
  cultoDaData,
  cultosDoMes,
  ehDiaDeCulto,
  modeloDoDia,
  type EtapaCulto,
  type PessoaNaEtapa,
} from "@/lib/culto";
import { addMonths, format, parseISO } from "date-fns";
import { DeslizarMes } from "@/components/deslizar-mes";
import { CabecalhoMes, Moldura } from "@/components/moldura";
import { hojeISO } from "@/lib/datas";
import { ultimoDiaDoMes } from "@/lib/resumo";
import { programacaoOcupaCulto } from "@/lib/pregacao";
import { meusCompromissos } from "@/lib/minha-escala";
import type { ProvaiEVede } from "@/lib/tipos";
import { exigirPerfil } from "@/lib/sessao";
import { DatasCulto } from "./datas-culto";
import { GradeCulto } from "./grade-culto";
import { LinhaDoCulto } from "./linha-do-culto";

export const dynamic = "force-dynamic";

/** Programa do culto de um sábado: etapas em linha do tempo, com quem está em cada uma (das escalas). */
export default async function ProgramaDoCulto({ params }: { params: Promise<{ data: string }> }) {
  const { data } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) notFound();
  if (!ehDiaDeCulto(data)) redirect("/culto");
  const culto = cultoDaData(data);
  const { supabase, perfil } = await exigirPerfil();
  const mes = data.slice(0, 7);
  // O mês inteiro: calendário do computador e pills do celular (o ponto indica alguém já escalado).
  const de = `${mes}-01`;
  const ate = ultimoDiaDoMes(mes);

  // Uma rodada só de consultas (antes eram duas, uma depois da outra).
  const [
    departamentos,
    { data: modelo },
    { data: dias },
    { data: pregacao },
    { data: proprias },
    { data: provai },
    { data: diasJanela },
    { data: pregJanela },
    meus,
  ] = await Promise.all([
    listarDepartamentos(supabase),
    supabase.from("culto_modelos").select("itens").maybeSingle<{ itens: EtapaCulto[] }>(),
    supabase
      .from("escala_dias")
      .select("departamento_id, mensagem_musical, pessoas:escala_dia_pessoas(funcao, ordem, membro:departamento_membros(nome, foto_url))")
      .eq("data", data),
    supabase
      .from("escala_pregacao")
      .select("pregador_nome, tema")
      .eq("data", data)
      .eq("culto", culto.culto)
      .maybeSingle<{ pregador_nome: string | null; tema: string | null }>(),
    // Programação do dia em que quem organiza escolhe o pregador (ex: Quarta do Poder).
    supabase
      .from("programacoes")
      .select("data, hora_inicio, titulo, pregador_nome")
      .eq("igreja_id", perfil.igreja_id)
      .eq("data", data)
      .eq("pregador_proprio", true)
      .not("pregador_nome", "is", null)
      .returns<{ data: string; hora_inicio: string | null; titulo: string; pregador_nome: string }[]>(),
    supabase
      .from("provai_e_vede")
      .select("video_id, titulo")
      .eq("data", data)
      .maybeSingle<Pick<ProvaiEVede, "video_id" | "titulo">>(),
    supabase.from("escala_dias").select("data, pessoas:escala_dia_pessoas(id)").gte("data", de).lte("data", ate),
    supabase.from("escala_pregacao").select("data").not("pregador_nome", "is", null).gte("data", de).lte("data", ate),
    meusCompromissos(supabase, perfil, data, data),
  ]);
  const dadaPelaProgramacao = (proprias ?? []).find((p) => programacaoOcupaCulto(culto.culto, p, data));

  const hoje = hojeISO();
  const proximoData = proximoCulto(hoje);
  // Dias de culto do mês (pills do celular).
  const sabados = cultosDoMes(mes);
  const comEscala = [
    ...((diasJanela ?? []) as unknown as { data: string; pessoas: { id: string }[] }[])
      .filter((d) => d.pessoas.length)
      .map((d) => d.data),
    ...(pregJanela ?? []).map((p) => p.data as string),
  ];
  const vizinho = (passo: number) => format(addMonths(parseISO(`${mes}-01`), passo), "yyyy-MM");

  const escalas = new Map<string, PessoaNaEtapa[]>();
  type Dia = {
    departamento_id: string;
    mensagem_musical: string | null;
    pessoas: { funcao: string | null; ordem: number; membro: { nome: string; foto_url: string | null } | null }[];
  };
  for (const d of (dias ?? []) as unknown as Dia[]) {
    const pessoas = [...d.pessoas]
      .sort((a, b) => a.ordem - b.ordem)
      .flatMap((p) => (p.membro ? [{ nome: p.membro.nome, funcao: p.funcao, foto_url: p.membro.foto_url }] : []));
    // Música: quem canta a mensagem musical (nome escrito pelo líder) entra na etapa "Mensagem musical".
    if (d.mensagem_musical) pessoas.push({ nome: d.mensagem_musical, funcao: FUNCAO_MENSAGEM, foto_url: null });
    escalas.set(d.departamento_id, [...(escalas.get(d.departamento_id) ?? []), ...pessoas]);
  }
  // Todas as etapas do programa; cada uma mostra quem os líderes já escalaram.
  // Sábado: o programa completo; quarta e domingo: as escalas do dia e a pregação.
  // Programa salvo pela igreja para este culto (sábado, quarta ou domingo); sem ele, o padrão.
  const salvoDoDia = etapasDoDia(modelo?.itens ?? [], diaDoCulto(culto.culto));
  const modeloDoCulto = salvoDoDia.length
    ? salvoDoDia
    : culto.culto === "sabado_manha"
      ? modeloPadrao(departamentos)
      : modeloDoDia(
          departamentos.filter((d) => escalas.get(d.id)?.length),
          horarioDoCulto(data),
        );
  const etapas = montarPrograma(modeloDoCulto, {
    escalas,
    nomeDepartamento: new Map(departamentos.map((d) => [d.id, d.nome])),
    pregador: pregacao?.pregador_nome
      ? { nome: pregacao.pregador_nome, tema: pregacao.tema }
      : dadaPelaProgramacao
        ? { nome: dadaPelaProgramacao.pregador_nome, tema: dadaPelaProgramacao.titulo }
        : null,
  });

  return (
    <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:items-start lg:gap-6 lg:space-y-0">
      {/* Computador: programa à esquerda e calendário à direita. Celular: fileira de sábados no topo. */}
      <div className="hidden lg:order-2 lg:block">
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
            <GradeCulto mes={mes} hoje={hoje} selecionado={data} comEscala={new Set(comEscala)} />
          </DeslizarMes>
        </Moldura>
      </div>
      <div className="lg:hidden">
        <DatasCulto
          sabados={sabados}
          mes={mes}
          anterior={vizinho(-1) >= PRIMEIRO_SABADO.slice(0, 7) ? primeiroSabado(vizinho(-1)) : null}
          posterior={primeiroSabado(vizinho(1))}
          selecionado={data}
          proximo={{ data: proximoData, hoje: proximoData === hoje }}
          comEscala={comEscala}
        />
      </div>

      <section className="space-y-3 lg:order-1">
        <div className="rounded-2xl bg-indigo-50/60 p-3 ring-1 ring-indigo-100">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-indigo-900">
              {meus.length ? "Você neste culto" : "Você não está escalado(a) neste culto"}
            </h2>
            <Link href="/minha-escala" className="shrink-0 text-xs font-medium text-indigo-700 hover:underline">
              Minha escala →
            </Link>
          </div>
          {meus.length > 0 && (
            <ul className="mt-2 space-y-1">
              {meus.map((m, i) => (
                <li key={i} className="text-sm text-slate-800">
                  <b>{m.onde}</b>
                  {m.detalhe && <span className="text-slate-500"> · {m.detalhe}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
        {podeEditarCulto(perfil) && (
          <div className="flex justify-end">
            <Link
              href={`/culto/modelo?dia=${diaDoCulto(culto.culto)}`}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50"
            >
              <Pencil size={14} /> Editar programa
            </Link>
          </div>
        )}
        <LinhaDoCulto etapas={etapas} ehHoje={data === hojeISO()} provai={provai ?? null} />
      </section>
    </div>
  );
}
