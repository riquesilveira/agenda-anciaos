import { NextResponse } from "next/server";
import { FUSO, hojeISO, somarDias } from "@/lib/datas";
import { avisoDoDia, avisoEscalado, contasDosAssociados, lembreteAssociado, lembretesDeVespera, type PendentesDoDepartamento } from "@/lib/escalas";
import { enviarPush, enviarPushMembro } from "@/lib/push";
import { porDoSol } from "@/lib/por-do-sol";
import { mensagemSemanaAnciao } from "@/lib/semana";
import { emailAtivo, enviarEmail, htmlAvisoEscala } from "@/lib/email/enviar";
import { anciaoDaSemana } from "@/lib/rodizio";
import type { RodizioSemana } from "@/lib/tipos";
import { supabaseAdmin } from "@/lib/supabase/servidor";
import { URL_SITE } from "@/lib/url";
import { FEED_PROVAI, PAGINA_PROVAI, videosDaPagina, videosDoFeed } from "@/lib/provai";

export const dynamic = "force-dynamic";

const TAREFA = "lembrete_vespera_escala";
const HORA = 18; // a partir das 18h (Brasília)

/**
 * Chamado a cada ~10 min (pg_cron no Supabase). Horários (Brasília):
 *  - quarta e domingo, a partir das 7h: "Hoje você está na escala" para quem
 *    está escalado no dia (app e e-mail);
 *  - sexta, a partir das 18h: lembrete da escala de sábado para os associados
 *    (app e e-mail; marca como avisados);
 *  - todo dia, a partir das 18h: os líderes recebem quem ainda falta avisar amanhã;
 *  - uma vez por dia: busca os vídeos novos do Provai e Vede no YouTube;
 *  - sábado, 10h (5 min antes do encerramento da Escola Sabatina): aviso aos líderes.
 * Chamadas repetidas não reenviam: o controle fica em execucoes_agendadas.
 */
export async function GET() {
  const agora = new Date();
  const [hora, minuto] = new Intl.DateTimeFormat("en-GB", { timeZone: FUSO, hour: "2-digit", minute: "2-digit", hour12: false })
    .format(agora)
    .split(":")
    .map(Number);
  const hoje = hojeISO(agora);
  const db = supabaseAdmin();

  // Sexta depois do pôr do sol (Londrina), início do sábado: "Feliz semana" para o ancião da semana.
  const semana = new Date(`${hoje}T12:00:00Z`).getUTCDay() === 5 && hora * 60 + minuto >= porDoSol(hoje) ? await felizSemana(db, hoje) : null;

  // Quem tem conta (membro) e acabou de ser escalado recebe "você está na escala".
  const escalados = await avisarEscalados(db, hoje);

  // Quarta e domingo, 7h: lembrete do próprio dia para quem está escalado.
  const diaDaSemana = new Date(`${hoje}T12:00:00Z`).getUTCDay();
  const doDia = (diaDaSemana === 3 || diaDaSemana === 0) && hora >= 7 ? await lembreteDoDia(db, hoje) : null;

  // Sábado, das 9h55 às 10h05: "faltam 5 min para o encerramento da Escola Sabatina".
  const minutoDoDia = hora * 60 + minuto;
  const encerramento = diaDaSemana === 6 && minutoDoDia >= 9 * 60 + 55 && minutoDoDia < 10 * 60 + 5 ? await avisoEncerramentoES(db, hoje) : null;

  // Uma vez por dia (a partir das 6h): vídeos do Provai e Vede.
  const provai = hora >= 6 ? await sincronizarProvai(db, hoje) : null;

  if (hora < HORA) return NextResponse.json({ ok: true, aguardando: `${HORA}h`, semana, escalados, doDia, provai, encerramento });

  const { error: jaFoi } = await db.from("execucoes_agendadas").insert({ tarefa: TAREFA, dia: hoje });
  if (jaFoi) return NextResponse.json({ ok: true, jaExecutado: hoje });

  const amanha = somarDias(hoje, 1);
  const { data: dias, error } = await db
    .from("escala_dias")
    .select(
      "data, horario, titulo, departamento:departamentos(id, nome, anciao_id, lideres:departamento_lideres(perfil_id, perfil:perfis(email))), pessoas:escala_dia_pessoas(id, avisado_em, resposta, lembrete_enviado_em, membro:departamento_membros(id, nome, token, whatsapp, email, lembretes_ativos_em, departamento:departamentos(igreja_id)))",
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
    departamento: {
      id: string;
      nome: string;
      anciao_id: string | null;
      lideres: { perfil_id: string; perfil: { email: string } | null }[];
    } | null;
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
        email: string | null;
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
  // Lembrete para os associados só na sexta (escala de sábado); quarta e domingo têm o lembrete do próprio dia.
  const vesperaDeSabado = diaDaSemana === 5;
  let associados = 0;
  for (const d of linhas) {
    if (!d.departamento || !vesperaDeSabado) continue;
    for (const p of d.pessoas) {
      if (!p.membro || p.lembrete_enviado_em || p.resposta) continue;
      const contasDoMembro = contas.porAssociado.get(p.membro.id) ?? [];
      const emails = emailsDe(p.membro.email, contasDoMembro, contas.email);
      if (!p.membro.lembretes_ativos_em && !contasDoMembro.length && !emails.length) continue;
      const lembrete = lembreteAssociado({ nome: p.membro.nome, dia: d, departamento: d.departamento.nome, token: p.membro.token, hoje });
      const enviados =
        (p.membro.lembretes_ativos_em ? await enviarPushMembro(p.membro.id, lembrete) : 0) +
        (contasDoMembro.length ? await enviarPush(contasDoMembro, lembrete) : 0) +
        (await mandarEmails(emails, {
          titulo: lembrete.titulo,
          corpo: lembrete.corpo,
          botao: "Confirmar presença",
          link: `${URL_SITE}/m/${p.membro.token}`,
          departamento: d.departamento.nome,
          responderPara: d.departamento.lideres.flatMap((l) => (l.perfil?.email ? [l.perfil.email] : [])),
        }));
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
 * Sexta ao pôr do sol, uma vez: o ancião da semana que começa no sábado
 * (rodízio da igreja; sem rodízio, o responsável pelo culto de sábado) recebe
 * os pregadores e as programações de sábado a sexta. Uma notificação por igreja.
 */
async function felizSemana(db: ReturnType<typeof supabaseAdmin>, hoje: string) {
  const TAREFA_SEMANA = "feliz_semana_anciao";
  const { error: jaFoi } = await db.from("execucoes_agendadas").insert({ tarefa: TAREFA_SEMANA, dia: hoje });
  if (jaFoi) return { jaExecutado: true };

  const inicio = somarDias(hoje, 1); // sábado
  const fim = somarDias(hoje, 7); // sexta
  const [{ data: rodizios, error }, { data: sabados }] = await Promise.all([
    db.from("rodizio_semana").select("igreja_id, inicio, anciaos"),
    db.from("escala_pregacao").select("igreja_id, anciao_id").eq("data", inicio).eq("culto", "sabado_manha"),
  ]);
  if (error) {
    console.error("Feliz semana: falha ao ler o rodízio", error);
    await db.from("execucoes_agendadas").delete().eq("tarefa", TAREFA_SEMANA).eq("dia", hoje);
    return { erro: true };
  }

  // Quem recebe em cada igreja: a conta do ancião do rodízio; sem rodízio, o responsável pelo culto de sábado.
  const destino = new Map<string, string>();
  for (const s of sabados ?? []) if (s.anciao_id) destino.set(s.igreja_id, s.anciao_id);
  for (const r of (rodizios ?? []) as RodizioSemana[]) {
    const a = anciaoDaSemana(r, inicio);
    if (a?.perfil_id) destino.set(r.igreja_id, a.perfil_id);
    else destino.delete(r.igreja_id); // rodízio sem conta para esta semana: ninguém recebe
  }
  const { data: nomes } = await db.from("perfis").select("id, nome").in("id", [...destino.values()]);
  const nomeDe = new Map((nomes ?? []).map((p) => [p.id as string, p.nome as string]));

  const enviados: string[] = [];
  for (const [igrejaId, perfilId] of destino) {
    const [{ data: pregacoes }, { data: programacoes }] = await Promise.all([
      db.from("escala_pregacao").select("data, pregador_nome").eq("igreja_id", igrejaId).gte("data", inicio).lte("data", fim).order("data"),
      db
        .from("programacoes")
        .select("data, data_fim, titulo, hora_inicio")
        .eq("igreja_id", igrejaId)
        .lte("data", fim)
        .or(`data.gte.${inicio},data_fim.gte.${inicio}`)
        .order("data")
        .order("hora_inicio", { nullsFirst: true }),
    ]);
    const mensagem = mensagemSemanaAnciao({
      nome: nomeDe.get(perfilId) ?? "",
      inicio,
      pregacoes: (pregacoes ?? []).map((p) => ({ data: p.data, pregador: p.pregador_nome })),
      programacoes: (programacoes ?? []).map((p) => ({ data: p.data < inicio ? inicio : p.data, titulo: p.titulo, hora: p.hora_inicio })),
    });
    const aparelhos = await enviarPush([perfilId], mensagem);
    enviados.push(`${nomeDe.get(perfilId) ?? perfilId}: ${aparelhos}`);
  }
  await db.from("execucoes_agendadas").update({ resultado: { inicio, enviados } }).eq("tarefa", TAREFA_SEMANA).eq("dia", hoje);
  return { inicio, enviados };
}

/**
 * Quarta e domingo, a partir das 7h, uma vez: quem está escalado hoje recebe
 * "Hoje você está na escala" (aparelhos do link pessoal, conta ligada e e-mail).
 * Quem respondeu "Não posso" não recebe.
 */
async function lembreteDoDia(db: ReturnType<typeof supabaseAdmin>, hoje: string) {
  const TAREFA_DIA = "lembrete_do_dia";
  const { error: jaFoi } = await db.from("execucoes_agendadas").insert({ tarefa: TAREFA_DIA, dia: hoje });
  if (jaFoi) return { jaExecutado: true };

  const { data, error } = await db
    .from("escala_dias")
    .select(
      "data, horario, titulo, departamento:departamentos(id, nome, lideres:departamento_lideres(perfil:perfis(email))), pessoas:escala_dia_pessoas(id, funcao, resposta, membro:departamento_membros(id, token, whatsapp, email, lembretes_ativos_em, departamento:departamentos(igreja_id)))",
    )
    .eq("data", hoje);
  if (error) {
    console.error("Lembrete do dia: falha ao ler a escala", error);
    await db.from("execucoes_agendadas").delete().eq("tarefa", TAREFA_DIA).eq("dia", hoje);
    return { erro: true };
  }
  type Dia = {
    data: string;
    horario: string | null;
    titulo: string | null;
    departamento: { id: string; nome: string; lideres: { perfil: { email: string } | null }[] } | null;
    pessoas: {
      id: string;
      funcao: string | null;
      resposta: string | null;
      membro: {
        id: string;
        token: string;
        whatsapp: string | null;
        email: string | null;
        lembretes_ativos_em: string | null;
        departamento: { igreja_id: string } | null;
      } | null;
    }[];
  };
  const dias = (data ?? []) as unknown as Dia[];
  const contas = await contasDe(
    db,
    dias.flatMap((d) =>
      d.pessoas.flatMap((p) => (p.membro?.departamento ? [{ id: p.membro.id, whatsapp: p.membro.whatsapp, igreja_id: p.membro.departamento.igreja_id }] : [])),
    ),
  );
  let avisados = 0;
  for (const d of dias) {
    if (!d.departamento) continue;
    for (const p of d.pessoas) {
      if (!p.membro || p.resposta === "recusado") continue;
      const aviso = avisoDoDia({ dia: d, departamento: d.departamento, funcao: p.funcao });
      const ids = contas.porAssociado.get(p.membro.id) ?? [];
      const enviados =
        (p.membro.lembretes_ativos_em ? await enviarPushMembro(p.membro.id, { ...aviso, url: `/m/${p.membro.token}` }) : 0) +
        (ids.length ? await enviarPush(ids, aviso) : 0) +
        (await mandarEmails(emailsDe(p.membro.email, ids, contas.email), {
          titulo: aviso.titulo,
          corpo: aviso.corpo,
          botao: "Ver a escala",
          link: `${URL_SITE}/m/${p.membro.token}`,
          departamento: d.departamento.nome,
          responderPara: d.departamento.lideres.flatMap((l) => (l.perfil?.email ? [l.perfil.email] : [])),
        }));
      if (enviados) avisados++;
    }
  }
  await db.from("execucoes_agendadas").update({ resultado: { avisados } }).eq("tarefa", TAREFA_DIA).eq("dia", hoje);
  return { avisados };
}

/** Contas (perfis) dos associados, ligadas pelo WhatsApp dentro da mesma igreja, e o e-mail de cada conta. */
async function contasDe(db: ReturnType<typeof supabaseAdmin>, associados: { id: string; whatsapp: string | null; igreja_id: string }[]) {
  const igrejas = [...new Set(associados.map((a) => a.igreja_id))];
  if (!igrejas.length) return { porAssociado: new Map<string, string[]>(), email: new Map<string, string>() };
  const { data: perfis } = await db
    .from("perfis")
    .select("id, whatsapp, igreja_id, email")
    .in("igreja_id", igrejas)
    .not("whatsapp", "is", null);
  return {
    porAssociado: contasDosAssociados(associados, perfis ?? []),
    email: new Map((perfis ?? []).map((p) => [p.id as string, p.email as string])),
  };
}

/** E-mails para avisar um associado: o da equipe e o das contas ligadas, sem repetir. */
function emailsDe(doAssociado: string | null, contas: string[], emailDaConta: Map<string, string>): string[] {
  const todos = [doAssociado, ...contas.map((id) => emailDaConta.get(id))].filter((e): e is string => Boolean(e));
  return [...new Set(todos.map((e) => e.trim().toLowerCase()))];
}

/** Manda o aviso da escala por e-mail (se o e-mail estiver configurado). Devolve quantos saíram. */
async function mandarEmails(
  para: string[],
  m: { titulo: string; corpo: string; botao: string; link: string; departamento: string; responderPara: string[] },
): Promise<number> {
  if (!para.length || !emailAtivo()) return 0;
  const rodape = `Você recebe este aviso porque está na equipe de ${m.departamento}. Para não receber mais, fale com o líder do ministério.`;
  const html = htmlAvisoEscala({ titulo: m.titulo, corpo: m.corpo, botao: m.botao, link: m.link, rodape });
  const texto = `${m.titulo}\n\n${m.corpo}\n\n${m.botao}: ${m.link}\n\n${rodape}`;
  let enviados = 0;
  for (const email of para) {
    try {
      await enviarEmail(email, m.titulo, html, texto, m.responderPara);
      enviados++;
    } catch (e) {
      console.error("Falha ao mandar aviso da escala por e-mail", email, e);
    }
  }
  return enviados;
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
      "id, funcao, dia:escala_dias(data, horario, titulo, departamento:departamentos(id, nome, lideres:departamento_lideres(perfil:perfis(email)))), membro:departamento_membros(id, token, whatsapp, email, departamento:departamentos(igreja_id))",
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
    dia: {
      data: string;
      horario: string | null;
      titulo: string | null;
      departamento: { id: string; nome: string; lideres: { perfil: { email: string } | null }[] } | null;
    } | null;
    membro: { id: string; token: string; whatsapp: string | null; email: string | null; departamento: { igreja_id: string } | null } | null;
  };
  const pendentes = (data ?? []) as unknown as Pendente[];
  if (!pendentes.length) return { avisados: 0 };

  const contas = await contasDe(
    db,
    pendentes.flatMap((p) => (p.membro?.departamento ? [{ id: p.membro.id, whatsapp: p.membro.whatsapp, igreja_id: p.membro.departamento.igreja_id }] : [])),
  );
  let avisados = 0;
  for (const p of pendentes) {
    if (!p.membro || !p.dia?.departamento || p.dia.data < hoje) continue;
    const ids = contas.porAssociado.get(p.membro.id) ?? [];
    const emails = emailsDe(p.membro.email, ids, contas.email);
    if (!ids.length && !emails.length) continue;
    const aviso = avisoEscalado({ dia: p.dia, departamento: p.dia.departamento, funcao: p.funcao, hoje });
    const enviados =
      (ids.length ? await enviarPush(ids, aviso) : 0) +
      (await mandarEmails(emails, {
        titulo: aviso.titulo,
        corpo: aviso.corpo,
        botao: "Ver e confirmar",
        link: `${URL_SITE}/m/${p.membro.token}`,
        departamento: p.dia.departamento.nome,
        responderPara: p.dia.departamento.lideres.flatMap((l) => (l.perfil?.email ? [l.perfil.email] : [])),
      }));
    if (enviados) avisados++;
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

/** Busca os vídeos do Provai e Vede (página do canal e feed) e guarda um por sábado. Falhou: tenta no próximo tick. */
async function sincronizarProvai(db: ReturnType<typeof supabaseAdmin>, hoje: string) {
  const TAREFA_PROVAI = "provai_e_vede";
  const { error: jaFoi } = await db.from("execucoes_agendadas").insert({ tarefa: TAREFA_PROVAI, dia: hoje });
  if (jaFoi) return null;
  const baixar = async (url: string) => {
    const r = await fetch(url, { headers: { "Accept-Language": "pt-BR" }, signal: AbortSignal.timeout(15_000), cache: "no-store" });
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return r.text();
  };
  const [pagina, feed] = await Promise.allSettled([baixar(PAGINA_PROVAI), baixar(FEED_PROVAI)]);
  const porData = new Map<string, { data: string; video_id: string; titulo: string }>();
  // O feed vem por último e prevalece (é o formato mais estável).
  if (pagina.status === "fulfilled") for (const v of videosDaPagina(pagina.value)) porData.set(v.data, v);
  if (feed.status === "fulfilled") for (const v of videosDoFeed(feed.value)) porData.set(v.data, v);
  if (!porData.size) {
    console.error("Provai e Vede: nada lido", pagina.status === "rejected" ? pagina.reason : "", feed.status === "rejected" ? feed.reason : "");
    await db.from("execucoes_agendadas").delete().eq("tarefa", TAREFA_PROVAI).eq("dia", hoje);
    return { ok: false };
  }
  const linhas = [...porData.values()].map((v) => ({ ...v, atualizado_em: new Date().toISOString() }));
  const { error } = await db.from("provai_e_vede").upsert(linhas, { onConflict: "data" });
  if (error) {
    console.error("Provai e Vede: falha ao gravar", error);
    await db.from("execucoes_agendadas").delete().eq("tarefa", TAREFA_PROVAI).eq("dia", hoje);
    return { ok: false };
  }
  return { ok: true, videos: linhas.length };
}

/** Sábado às 10h: todos os líderes cadastrados recebem o aviso do encerramento da Escola Sabatina (10h05). */
async function avisoEncerramentoES(db: ReturnType<typeof supabaseAdmin>, hoje: string) {
  const TAREFA_ES = "aviso_encerramento_es";
  const { error: jaFoi } = await db.from("execucoes_agendadas").insert({ tarefa: TAREFA_ES, dia: hoje });
  if (jaFoi) return null;
  const [{ data: lideres }, { data: deDepartamento }] = await Promise.all([
    db.from("perfis").select("id").eq("papel", "lider"),
    db.from("departamento_lideres").select("perfil_id"),
  ]);
  const ids = [...new Set([...(lideres ?? []).map((p) => p.id as string), ...(deDepartamento ?? []).map((l) => l.perfil_id as string)])];
  const aparelhos = await enviarPush(ids, {
    titulo: "Encerramento da Escola Sabatina às 10h05",
    corpo: "Faltam 5 minutos. Peça aos professores que encaminhem para o encerramento e confira se todos estarão na nave às 10h05.",
    url: `${URL_SITE}/culto/${hoje}`,
    tag: `encerramento-es-${hoje}`,
  });
  return { lideres: ids.length, aparelhos };
}
