import { NextResponse } from "next/server";
import { FUSO, hojeISO, somarDias } from "@/lib/datas";
import { avisoEscalado, contasDosAssociados, lembreteAssociado, lembretesDeVespera, type PendentesDoDepartamento } from "@/lib/escalas";
import { enviarPush, enviarPushMembro } from "@/lib/push";
import { porDoSol } from "@/lib/por-do-sol";
import { mensagemSemanaAnciao } from "@/lib/semana";
import { supabaseAdmin } from "@/lib/supabase/servidor";

export const dynamic = "force-dynamic";

const TAREFA = "lembrete_vespera_escala";
const HORA = 18; // a partir das 18h (Brasília)

/**
 * Chamado pelo keep-alive a cada ~10 min (.github/workflows/keep-alive.yml).
 * A partir das 18h, uma vez por dia:
 *  1. manda o lembrete automático aos associados escalados amanhã que ativaram
 *     os lembretes no link pessoal (e marca como avisados);
 *  2. avisa os líderes (notificação no celular) de quem ainda falta avisar. Chamadas repetidas não
 * reenviam: o controle fica em execucoes_agendadas.
 */
export async function GET() {
  const agora = new Date();
  const [hora, minuto] = new Intl.DateTimeFormat("en-GB", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hour12: false })
    .format(agora)
    .split(":")
    .map(Number);
  const hoje = hojeISO(agora);
  const db = supabaseAdmin();

  // Sábado depois do pôr do sol (Londrina): "Feliz semana" para o ancião da semana.
  const semana = new Date(`${hoje}T12:00:00Z`).getUTCDay() === 6 && hora * 60 + minuto >= porDoSol(hoje) ? await felizSemana(db, hoje) : null;

  // Quem tem conta (membro) e acabou de ser escalado recebe "você está na escala".
  const escalados = await avisarEscalados(db, hoje);

  if (hora < HORA) return NextResponse.json({ ok: true, aguardando: `${HORA}h`, semana, escalados });

  const { error: jaFoi } = await db.from("execucoes_agendadas").insert({ tarefa: TAREFA, dia: hoje });
  if (jaFoi) return NextResponse.json({ ok: true, jaExecutado: hoje });

  const amanha = somarDias(hoje, 1);
  const { data: dias, error } = await db
    .from("escala_dias")
    .select(
      "data, horario, titulo, departamento:departamentos(id, nome, anciao_id, lideres:departamento_lideres(perfil_id)), pessoas:escala_dia_pessoas(id, avisado_em, resposta, lembrete_enviado_em, membro:departamento_membros(id, nome, token, whatsapp, lembretes_ativos_em, departamento:departamentos(igreja_id)))",
    )
    .eq("data", amanha);
  if (error) {
    console.error("Lembrete de véspera: falha ao ler a escala", error);
    await db.from("execucoes_agendadas").delete().eq("tarefa", TAREFA).eq("dia", hoje); // tenta de novo no próximo tick
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  type Linha = {
    data: string;
    horario: string | null;
    titulo: string | null;
    departamento: { id: string; nome: string; anciao_id: string | null; lideres: { perfil_id: string }[] } | null;
    pessoas: {
      id: string;
      avisado_em: string | null;
      resposta: string | null;
      lembrete_enviado_em: string | null;
      membro: {
        id: string;
        nome: string;
        token: string;
        whatsapp: string | null;
        lembretes_ativos_em: string | null;
        departamento: { igreja_id: string } | null;
      } | null;
    }[];
  };
  const linhas = (dias ?? []) as unknown as Linha[];

  // 1. Lembrete automático para quem ativou no link pessoal ou tem conta (membro com o mesmo WhatsApp).
  const contas = await contasDe(
    db,
    linhas.flatMap((d) =>
      d.pessoas.flatMap((p) =>
        p.membro?.departamento ? [{ id: p.membro.id, whatsapp: p.membro.whatsapp, igreja_id: p.membro.departamento.igreja_id }] : [],
      ),
    ),
  );
  let associados = 0;
  for (const d of linhas) {
    if (!d.departamento) continue;
    for (const p of d.pessoas) {
      if (!p.membro || p.lembrete_enviado_em || p.resposta) continue;
      const contasDoMembro = contas.get(p.membro.id) ?? [];
      if (!p.membro.lembretes_ativos_em && !contasDoMembro.length) continue;
      const lembrete = lembreteAssociado({ nome: p.membro.nome, dia: d, departamento: d.departamento.nome, token: p.membro.token, hoje });
      const enviados =
        (p.membro.lembretes_ativos_em ? await enviarPushMembro(p.membro.id, lembrete) : 0) +
        (contasDoMembro.length ? await enviarPush(contasDoMembro, lembrete) : 0);
      if (!enviados) continue;
      associados++;
      const agoraISO = new Date().toISOString();
      p.lembrete_enviado_em = agoraISO;
      p.avisado_em ??= agoraISO;
      await db.from("escala_dia_pessoas").update({ lembrete_enviado_em: agoraISO, avisado_em: p.avisado_em }).eq("id", p.id);
    }
  }

  // 2. Para os líderes: quem ainda precisa de um WhatsApp.
  const porDepartamento = new Map<string, PendentesDoDepartamento>();
  for (const d of linhas) {
    if (!d.departamento) continue;
    const atual = porDepartamento.get(d.departamento.id) ?? {
      departamento: { id: d.departamento.id, nome: d.departamento.nome, anciao_id: d.departamento.anciao_id },
      lideres: d.departamento.lideres.map((l) => l.perfil_id),
      pessoas: [],
    };
    for (const p of d.pessoas) if (!p.avisado_em && !p.resposta && p.membro) atual.pessoas.push(p.membro.nome);
    porDepartamento.set(d.departamento.id, atual);
  }

  const lembretes = lembretesDeVespera([...porDepartamento.values()], amanha);
  let aparelhos = 0;
  for (const [perfilId, notificacao] of lembretes) aparelhos += await enviarPush([perfilId], notificacao);

  const resultado = { amanha, associados, lideres: lembretes.size, aparelhos };
  await db.from("execucoes_agendadas").update({ resultado }).eq("tarefa", TAREFA).eq("dia", hoje);
  return NextResponse.json({ ok: true, ...resultado });
}

/**
 * Sábado ao pôr do sol, uma vez: o ancião responsável pelo culto do próximo
 * sábado (o "ancião da semana") recebe os pregadores e as programações de
 * domingo a sábado. Uma notificação por igreja.
 */
async function felizSemana(db: ReturnType<typeof supabaseAdmin>, hoje: string) {
  const TAREFA_SEMANA = "feliz_semana_anciao";
  const { error: jaFoi } = await db.from("execucoes_agendadas").insert({ tarefa: TAREFA_SEMANA, dia: hoje });
  if (jaFoi) return { jaExecutado: true };

  const inicio = somarDias(hoje, 1); // domingo
  const fim = somarDias(hoje, 7); // sábado
  const { data: responsaveis, error } = await db
    .from("escala_pregacao")
    .select("igreja_id, anciao_id, anciao:perfis(nome)")
    .eq("data", fim)
    .eq("culto", "sabado_manha");
  if (error) {
    console.error("Feliz semana: falha ao ler a escala", error);
    await db.from("execucoes_agendadas").delete().eq("tarefa", TAREFA_SEMANA).eq("dia", hoje);
    return { erro: true };
  }

  const enviados: string[] = [];
  for (const r of (responsaveis ?? []) as unknown as { igreja_id: string; anciao_id: string; anciao: { nome: string } | null }[]) {
    const [{ data: pregacoes }, { data: programacoes }] = await Promise.all([
      db
        .from("escala_pregacao")
        .select("data, pregador_nome")
        .eq("igreja_id", r.igreja_id)
        .gte("data", inicio)
        .lte("data", fim)
        .order("data"),
      db
        .from("programacoes")
        .select("data, data_fim, titulo, hora_inicio")
        .eq("igreja_id", r.igreja_id)
        .lte("data", fim)
        .or(`data.gte.${inicio},data_fim.gte.${inicio}`)
        .order("data")
        .order("hora_inicio", { nullsFirst: true }),
    ]);
    const mensagem = mensagemSemanaAnciao({
      nome: r.anciao?.nome ?? "",
      inicio,
      pregacoes: (pregacoes ?? []).map((p) => ({ data: p.data, pregador: p.pregador_nome })),
      programacoes: (programacoes ?? []).map((p) => ({ data: p.data < inicio ? inicio : p.data, titulo: p.titulo, hora: p.hora_inicio })),
    });
    const aparelhos = await enviarPush([r.anciao_id], mensagem);
    enviados.push(`${r.anciao?.nome ?? r.anciao_id}: ${aparelhos}`);
  }
  await db.from("execucoes_agendadas").update({ resultado: { inicio, enviados } }).eq("tarefa", TAREFA_SEMANA).eq("dia", hoje);
  return { inicio, enviados };
}

/** Contas (perfis) dos associados, ligadas pelo WhatsApp dentro da mesma igreja. */
async function contasDe(db: ReturnType<typeof supabaseAdmin>, associados: { id: string; whatsapp: string | null; igreja_id: string }[]) {
  const igrejas = [...new Set(associados.map((a) => a.igreja_id))];
  if (!igrejas.length) return new Map<string, string[]>();
  const { data: perfis } = await db.from("perfis").select("id, whatsapp, igreja_id").in("igreja_id", igrejas).not("whatsapp", "is", null);
  return contasDosAssociados(associados, perfis ?? []);
}

/**
 * A cada tick: quem foi escalado há pelo menos 5 minutos (dá tempo do líder
 * terminar de montar) e tem conta recebe "você está na escala". Marca
 * conta_avisada_em em todos os lidos, com ou sem conta, para não reler.
 */
async function avisarEscalados(db: ReturnType<typeof supabaseAdmin>, hoje: string) {
  const limite = new Date(Date.now() - 5 * 60_000).toISOString();
  const { data, error } = await db
    .from("escala_dia_pessoas")
    .select(
      "id, funcao, dia:escala_dias(data, horario, titulo, departamento:departamentos(id, nome)), membro:departamento_membros(id, whatsapp, departamento:departamentos(igreja_id))",
    )
    .is("conta_avisada_em", null)
    .lt("created_at", limite)
    .limit(300);
  if (error) {
    console.error("Aviso de escalado: falha ao ler", error);
    return { erro: true };
  }
  type Pendente = {
    id: string;
    funcao: string | null;
    dia: { data: string; horario: string | null; titulo: string | null; departamento: { id: string; nome: string } | null } | null;
    membro: { id: string; whatsapp: string | null; departamento: { igreja_id: string } | null } | null;
  };
  const pendentes = (data ?? []) as unknown as Pendente[];
  if (!pendentes.length) return { avisados: 0 };

  const contas = await contasDe(
    db,
    pendentes.flatMap((p) => (p.membro?.departamento ? [{ id: p.membro.id, whatsapp: p.membro.whatsapp, igreja_id: p.membro.departamento.igreja_id }] : [])),
  );
  let avisados = 0;
  for (const p of pendentes) {
    const ids = p.membro ? contas.get(p.membro.id) : undefined;
    if (!ids?.length || !p.dia?.departamento || p.dia.data < hoje) continue;
    if (await enviarPush(ids, avisoEscalado({ dia: p.dia, departamento: p.dia.departamento, funcao: p.funcao, hoje }))) avisados++;
  }
  await db
    .from("escala_dia_pessoas")
    .update({ conta_avisada_em: new Date().toISOString() })
    .in(
      "id",
      pendentes.map((p) => p.id),
    );
  return { avisados };
}
