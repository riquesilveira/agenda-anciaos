"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { detectarConflitos, type Conflito } from "@/lib/conflitos";
import { exigirPerfil } from "@/lib/sessao";
import { listarDepartamentos, listarProgramacoes, meusMinisterios, obterRodizio } from "@/lib/consultas";
import { anciaoDaSemana } from "@/lib/rodizio";
import { notificarNovaProgramacao } from "@/lib/notificacoes";
import { enviarPush } from "@/lib/push";
import { departamentosParaCriar, ehLideranca, MAX_LIDERES, podeEditarCulto } from "@/lib/permissoes";
import { limparSigla, sugerirSigla } from "@/lib/siglas";
import { CORES_PESSOA, cultoValido } from "@/lib/pregacao";
import { dddDe, prepararWhatsapp } from "@/lib/resumo";
import { supabaseAdmin } from "@/lib/supabase/servidor";
import { horarioDoCulto, type DiaPrograma, type EtapaCulto } from "@/lib/culto";
import type { Origem, Papel } from "@/lib/tipos";
import { URL_SITE } from "@/lib/url";
import { ehDepartamentoDeClasses, normalizarNiveis } from "@/lib/classes";
import { hojeISO } from "@/lib/datas";
import { registrarNotificacao } from "@/lib/caixa";

export interface EstadoFormProgramacao {
  erro?: string;
  conflitos?: Conflito[];
}

const ORIGENS_VALIDAS: Origem[] = ["associacao", "distrito", "local"];

function texto(form: FormData, campo: string): string | null {
  const v = String(form.get(campo) ?? "").trim();
  return v || null;
}

export async function salvarProgramacao(_anterior: EstadoFormProgramacao, form: FormData): Promise<EstadoFormProgramacao> {
  const { supabase, perfil } = await exigirPerfil();

  const id = texto(form, "id");
  // Líder só cadastra programações locais (as da Associação/distrito são dos anciãos).
  const origem = (perfil.papel === "lider" ? "local" : texto(form, "origem")) as Origem;
  const dados = {
    titulo: texto(form, "titulo"),
    descricao: texto(form, "descricao"),
    data: texto(form, "data"),
    data_fim: texto(form, "data_fim"),
    hora_inicio: texto(form, "hora_inicio"),
    hora_fim: texto(form, "hora_fim"),
    local: texto(form, "local"),
    origem,
    departamento_id: texto(form, "departamento_id"),
    // Pregador escolhido por quem organiza: o nome é opcional (pode vir depois).
    pregador_proprio: form.get("pregador_proprio") === "1",
    pregador_nome: form.get("pregador_proprio") === "1" ? (texto(form, "pregador_nome")?.slice(0, 80) ?? null) : null,
  };

  if (!dados.titulo || !dados.data) return { erro: "Título e data são obrigatórios." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dados.data)) return { erro: "Data inválida." };
  if (!ORIGENS_VALIDAS.includes(origem)) return { erro: "Origem inválida." };
  if (dados.data_fim === dados.data) dados.data_fim = null;
  if (dados.data_fim && (!/^\d{4}-\d{2}-\d{2}$/.test(dados.data_fim) || dados.data_fim < dados.data)) {
    return { erro: "A data final precisa ser depois da data inicial." };
  }
  if (dados.hora_inicio && dados.hora_fim && dados.hora_fim < dados.hora_inicio) {
    return { erro: "O horário de término é antes do início." };
  }
  if (perfil.papel === "lider") {
    // O banco (RLS) também recusa; aqui é só para dar uma mensagem clara.
    const permitidos = departamentosParaCriar(perfil, await listarDepartamentos(supabase));
    if (!dados.departamento_id || !permitidos.some((d) => d.id === dados.departamento_id)) {
      return { erro: "Você só pode cadastrar programações dos departamentos que lidera." };
    }
  }

  // Conflitos são só aviso: na primeira tentativa mostramos, e o usuário
  // pode confirmar com "Salvar mesmo assim".
  if (form.get("confirmar") !== "1") {
    const doPeriodo = await listarProgramacoes(supabase, dados.data, dados.data_fim ?? dados.data);
    const conflitos = detectarConflitos({ ...dados, id, data: dados.data }, doPeriodo);
    if (conflitos.length) return { conflitos };
  }

  if (id) {
    const { error } = await supabase
      .from("programacoes")
      .update({ ...dados, atualizado_por: perfil.id })
      .eq("id", id);
    if (error) return { erro: "Não foi possível salvar. Tente de novo." };
    revalidatePath("/", "layout");
    redirect(`/?mes=${dados.data.slice(0, 7)}`);
  }

  const { data: criada, error } = await supabase
    .from("programacoes")
    .insert({ ...dados, igreja_id: perfil.igreja_id, criado_por: perfil.id, atualizado_por: perfil.id })
    .select("id")
    .single();
  if (error || !criada) return { erro: "Não foi possível salvar. Tente de novo." };

  // Aviso por e-mail depois da resposta: nunca atrasa (nem derruba) o cadastro.
  after(() => notificarNovaProgramacao(criada.id));
  revalidatePath("/", "layout");
  // Página do evento com o botão "Avisar no WhatsApp".
  redirect(`/programacoes/${criada.id}?criado=1`);
}

export async function excluirProgramacao(form: FormData) {
  const { supabase } = await exigirPerfil();
  const id = String(form.get("id"));
  const { data } = await supabase.from("programacoes").delete().eq("id", id).select("data").single();
  revalidatePath("/", "layout");
  redirect(data ? `/?mes=${String(data.data).slice(0, 7)}` : "/");
}

/** Excluir pelo calendário (lixeira da linha do tempo). Só anciãos/pastor; RLS garante a igreja. */
export async function removerProgramacao(id: string): Promise<{ erro?: string }> {
  const { supabase, perfil } = await exigirPerfil();
  if (!ehLideranca(perfil)) return { erro: "Só anciãos e o pastor podem excluir programações." };
  const { data, error } = await supabase.from("programacoes").delete().eq("id", id).select("id");
  if (error || !data?.length) return { erro: "Não foi possível excluir esta programação." };
  revalidatePath("/", "layout");
  return {};
}

export async function marcarAvisado(form: FormData) {
  const { supabase, perfil } = await exigirPerfil();
  const id = String(form.get("id"));
  const avisado = form.get("avisado") === "1";
  await supabase
    .from("programacoes")
    .update(
      avisado
        ? { lider_avisado_em: new Date().toISOString(), lider_avisado_por: perfil.id }
        : { lider_avisado_em: null, lider_avisado_por: null },
    )
    .eq("id", id);
  revalidatePath("/", "layout");
}

export interface EstadoDepartamento extends EstadoConvite {
  ok?: boolean;
}

function dadosDepartamento(form: FormData) {
  const nome = texto(form, "nome");
  return {
    nome,
    sigla: limparSigla(texto(form, "sigla") ?? "") || (nome ? sugerirSigla(nome) : "") || null,
    anciao_id: texto(form, "anciao_id"),
  };
}

function erroDepartamento(error: { code?: string; message?: string }): string {
  if (error.code === "23505") {
    return /sigla/.test(error.message ?? "")
      ? "Já existe um departamento com essa sigla."
      : "Já existe um departamento com esse nome.";
  }
  return "Não foi possível salvar o departamento.";
}

/** Cria o departamento e, se vier o e-mail do líder, já gera o convite. */
export async function criarDepartamento(_anterior: EstadoDepartamento, form: FormData): Promise<EstadoDepartamento> {
  const { supabase, perfil } = await exigirPerfil();
  if (!ehLideranca(perfil)) return { erro: "Só anciãos e o pastor podem criar departamentos." };
  const dados = dadosDepartamento(form);
  if (!dados.nome) return { erro: "Informe o nome do departamento." };

  const liderNome = texto(form, "lider_nome");
  const liderEmail = texto(form, "lider_email");
  const liderWhatsapp = texto(form, "lider_whatsapp");

  const { data: dep, error } = await supabase
    .from("departamentos")
    .insert({ ...dados, igreja_id: perfil.igreja_id, lider_nome: liderNome, lider_whatsapp: liderWhatsapp })
    .select("id")
    .single();
  if (error || !dep) return { erro: error ? erroDepartamento(error) : "Não foi possível salvar o departamento." };

  revalidatePath("/", "layout");
  if (!liderEmail) return { ok: true };
  if (!liderNome) return { ok: true, erro: "Departamento criado. Para convidar o líder, informe também o nome." };
  const convite = await gerarConviteLider(perfil, supabase, dep.id, liderNome, liderEmail, liderWhatsapp);
  return { ok: true, ...convite };
}

export async function editarDepartamento(_anterior: EstadoDepartamento, form: FormData): Promise<EstadoDepartamento> {
  const { supabase, perfil } = await exigirPerfil();
  if (!ehLideranca(perfil)) return { erro: "Só anciãos e o pastor podem editar departamentos." };
  const id = texto(form, "id");
  const dados = dadosDepartamento(form);
  if (!id || !dados.nome) return { erro: "Informe o nome do departamento." };
  const { error } = await supabase
    .from("departamentos")
    .update({ ...dados, lider_nome: texto(form, "lider_nome"), lider_whatsapp: texto(form, "lider_whatsapp") })
    .eq("id", id);
  if (error) return { erro: erroDepartamento(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function excluirDepartamento(form: FormData) {
  const { supabase, perfil } = await exigirPerfil();
  if (!ehLideranca(perfil)) return;
  await supabase
    .from("departamentos")
    .delete()
    .eq("id", String(form.get("id")));
  revalidatePath("/", "layout");
}

export async function sair() {
  const { supabase } = await exigirPerfil();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function salvarMeuPerfil(
  _anterior: { ok?: boolean; erro?: string },
  form: FormData,
): Promise<{ ok?: boolean; erro?: string }> {
  const { supabase, perfil } = await exigirPerfil();
  const nome = texto(form, "nome");
  if (!nome) return { erro: "Informe seu nome." };
  const cor = texto(form, "cor");
  // Só o próprio perfil (id da sessão); papel e igreja não são editáveis (grant por coluna).
  const { error } = await supabase
    .from("perfis")
    .update({
      nome,
      tratamento: texto(form, "tratamento"),
      whatsapp: texto(form, "whatsapp"),
      cor: cor && cor in CORES_PESSOA ? cor : null,
    })
    .eq("id", perfil.id);
  if (error) {
    console.error("Falha ao salvar perfil", perfil.id, error);
    return { erro: "Não foi possível salvar. Tente de novo." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** URL pública esperada para um arquivo do bucket "fotos" (só aceita a do próprio caminho). */
function urlDaFoto(url: string | null, caminho: string): string | null | false {
  if (url === null) return null;
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/fotos/${caminho}`;
  return url.startsWith(`${base}?v=`) && url.length < base.length + 30 ? url : false;
}

/** Grava a foto do próprio perfil (o arquivo já foi enviado ao Storage pelo navegador). */
export async function salvarFotoPerfil(url: string | null): Promise<{ erro?: string }> {
  const { supabase, perfil } = await exigirPerfil();
  const valida = urlDaFoto(url, `perfis/${perfil.id}.jpg`);
  if (valida === false) return { erro: "Foto inválida." };
  const { error } = await supabase.from("perfis").update({ foto_url: valida }).eq("id", perfil.id);
  if (error) return { erro: "Não foi possível salvar a foto." };
  revalidatePath("/", "layout");
  return {};
}

/** Abre outra igreja (só as liberadas em perfil_igrejas; conferido no banco). */
export async function trocarIgreja(igrejaId: string) {
  const { supabase } = await exigirPerfil();
  const { data: trocou } = await supabase.rpc("trocar_igreja", { destino: igrejaId });
  if (!trocou) return;
  revalidatePath("/", "layout");
  redirect("/");
}

/** Programações de um período (o calendário busca os meses vizinhos em segundo plano). RLS. */
export async function programacoesDoPeriodo(de: string, ate: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(de) || !/^\d{4}-\d{2}-\d{2}$/.test(ate)) return [];
  const { supabase } = await exigirPerfil();
  return listarProgramacoes(supabase, de, ate);
}

export interface EstadoConvite {
  erro?: string;
  link?: string;
  nome?: string;
  whatsapp?: string | null;
  departamento?: string;
}

/**
 * Anciãos/pastor convidam o líder de um departamento. Gera um link de uso
 * único (válido por 24h) para a pessoa criar a própria senha; o ancião envia
 * pelo WhatsApp. Não depende de e-mail.
 */
export async function convidarLider(_anterior: EstadoConvite, form: FormData): Promise<EstadoConvite> {
  const { supabase, perfil } = await exigirPerfil();
  if (!ehLideranca(perfil)) return { erro: "Só anciãos e o pastor podem convidar líderes." };
  const departamentoId = texto(form, "departamento_id");
  const nome = texto(form, "nome");
  const email = texto(form, "email");
  if (!departamentoId || !nome || !email) return { erro: "Preencha nome e e-mail." };
  return gerarConviteLider(perfil, supabase, departamentoId, nome, email, texto(form, "whatsapp"));
}

/**
 * Cadastra (ou reaproveita) o usuário do líder, vincula ao departamento e
 * devolve um link de uso único (24h) para ele criar a senha. Quem chama já
 * conferiu que é ancião/pastor.
 */
async function gerarConviteLider(
  perfil: { igreja_id: string },
  supabase: Awaited<ReturnType<typeof exigirPerfil>>["supabase"],
  departamentoId: string,
  nome: string,
  emailInformado: string,
  whatsapp: string | null,
): Promise<EstadoConvite> {
  const email = emailInformado.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { erro: "E-mail do líder inválido." };

  // O departamento precisa ser desta igreja (o cliente com sessão só enxerga os dela).
  const { data: dep } = await supabase.from("departamentos").select("id, nome").eq("id", departamentoId).single();
  if (!dep) return { erro: "Departamento não encontrado." };

  const admin = supabaseAdmin();
  const { data: existente } = await admin.from("perfis").select("id, igreja_id, papel").eq("email", email).maybeSingle();
  if (existente && existente.igreja_id !== perfil.igreja_id) {
    return { erro: "Este e-mail já está cadastrado em outra igreja." };
  }
  // No máximo 2 líderes por departamento (o banco também garante).
  const { data: atuais } = await admin.from("departamento_lideres").select("perfil_id").eq("departamento_id", dep.id);
  if ((atuais ?? []).filter((l) => l.perfil_id !== existente?.id).length >= MAX_LIDERES) {
    return { erro: `${dep.nome} já tem ${MAX_LIDERES} líderes. Remova um antes de convidar outro.` };
  }

  // Usuário novo: convite. Já existente: link para (re)definir a senha.
  let tipo: "invite" | "recovery" = existente ? "recovery" : "invite";
  let gerado = existente
    ? await admin.auth.admin.generateLink({ type: "recovery", email })
    : await admin.auth.admin.generateLink({ type: "invite", email, options: { data: { nome } } });
  if (gerado.error && tipo === "invite" && /registered|exists/i.test(gerado.error.message)) {
    tipo = "recovery";
    gerado = await admin.auth.admin.generateLink({ type: "recovery", email });
  }
  if (gerado.error || !gerado.data.user) {
    console.error("Falha ao gerar convite", gerado.error);
    return { erro: "Não foi possível gerar o convite. Tente de novo." };
  }
  const usuarioId = gerado.data.user.id;

  if (!existente) {
    const { error } = await admin.from("perfis").insert({
      id: usuarioId,
      igreja_id: perfil.igreja_id,
      nome,
      papel: "lider",
      email,
      whatsapp,
    });
    if (error) return { erro: "Não foi possível cadastrar o líder." };
  }
  const { error: erroLider } = await admin.from("departamento_lideres").upsert({ departamento_id: dep.id, perfil_id: usuarioId });
  if (erroLider) return { erro: `${dep.nome} já tem 2 líderes. Remova um antes de convidar outro.` };
  // Mantém nome/WhatsApp do líder visíveis no departamento (usados nos lembretes).
  await admin.from("departamentos").update({ lider_nome: nome, lider_whatsapp: whatsapp }).eq("id", dep.id);

  const base = URL_SITE;
  const link = `${base}/definir-senha?token_hash=${encodeURIComponent(gerado.data.properties.hashed_token)}&type=${tipo}`;
  revalidatePath("/departamentos");
  return { link, nome, whatsapp, departamento: dep.nome };
}

/** Aprova o pedido de acesso de ancião feito pelo link de entrada. Só anciãos/pastor. */
export async function aprovarAnciao(form: FormData) {
  const { supabase, perfil } = await exigirPerfil();
  if (!ehLideranca(perfil)) return;
  // Cliente com sessão: o RLS só deixa ver perfis da própria igreja.
  const { data: alvo } = await supabase
    .from("perfis")
    .select("id, pedido_anciao_em")
    .eq("id", String(form.get("perfil_id")))
    .maybeSingle();
  if (!alvo?.pedido_anciao_em) return;
  // papel não é editável pelo usuário (grant por coluna): grava com a chave de servidor.
  const { error } = await supabaseAdmin().from("perfis").update({ papel: "anciao", pedido_anciao_em: null }).eq("id", alvo.id);
  if (error) console.error("Falha ao aprovar ancião", error);
  revalidatePath("/", "layout");
}

/**
 * Remove o acesso de um líder (apaga o usuário). Só anciãos/pastor, só para
 * líderes da própria igreja. As programações que ele cadastrou continuam.
 */
export async function removerAcesso(form: FormData) {
  const { supabase, perfil } = await exigirPerfil();
  if (!ehLideranca(perfil)) return;
  // Cliente com sessão: o RLS só deixa ver perfis da própria igreja.
  const { data: alvo } = await supabase
    .from("perfis")
    .select("id, papel, entrou_pelo_link_em")
    .eq("id", String(form.get("perfil_id")))
    .maybeSingle();
  // Líderes, ou quem entrou sozinho pelo link (inclusive como ancião).
  if (!alvo || alvo.id === perfil.id || (alvo.papel !== "lider" && !alvo.entrou_pelo_link_em)) return;
  const { error } = await supabaseAdmin().auth.admin.deleteUser(alvo.id);
  if (error) console.error("Falha ao remover acesso", error);
  revalidatePath("/", "layout");
}

/**
 * Muda os departamentos que alguém lidera e o papel (líder/membro). Ancião ou
 * pastor: só pessoas da própria igreja que sejam líder ou membro. Master: de
 * qualquer igreja e também pode tornar ancião. A identidade de quem altera
 * vem da sessão; papel e vínculos são gravados com a chave de servidor depois
 * dessas conferências. O limite de 2 líderes é garantido no banco.
 */
export async function alterarLideranca(form: FormData): Promise<{ erro?: string }> {
  const { perfil } = await exigirPerfil();
  const master = perfil.master === true;
  if (!master && !ehLideranca(perfil)) return { erro: "Só anciãos e o pastor podem alterar." };

  const admin = supabaseAdmin();
  const { data: alvo } = await admin
    .from("perfis")
    .select("id, igreja_id, papel, nome")
    .eq("id", String(form.get("perfil_id") ?? ""))
    .maybeSingle<{ id: string; igreja_id: string; papel: Papel; nome: string }>();
  if (!alvo) return { erro: "Pessoa não encontrada." };
  if (!master) {
    if (alvo.igreja_id !== perfil.igreja_id) return { erro: "Essa pessoa é de outra igreja." };
    if (alvo.papel !== "lider" && alvo.papel !== "membro") return { erro: "Ancião e pastor só o administrador altera." };
  }

  const permitidos: Papel[] = master ? ["lider", "membro", "anciao", "pastor"] : ["lider", "membro"];
  const papel = (String(form.get("papel") ?? alvo.papel) as Papel) || alvo.papel;
  if (!permitidos.includes(papel)) return { erro: "Papel inválido." };

  // Só departamentos da igreja da pessoa; membro não lidera nada.
  const escolhidos = papel === "membro" ? [] : form.getAll("departamento_id").map(String);
  const { data: daIgreja } = await admin.from("departamentos").select("id, nome").eq("igreja_id", alvo.igreja_id);
  const validos = (daIgreja ?? []).filter((d) => escolhidos.includes(d.id));

  const { data: atuais } = await admin.from("departamento_lideres").select("departamento_id").eq("perfil_id", alvo.id);
  const tinha = new Set((atuais ?? []).map((x) => x.departamento_id as string));
  const fica = new Set(validos.map((d) => d.id));
  const sair = [...tinha].filter((id) => !fica.has(id));
  const entrar = validos.filter((d) => !tinha.has(d.id));

  if (sair.length) {
    await admin.from("departamento_lideres").delete().eq("perfil_id", alvo.id).in("departamento_id", sair);
  }
  for (const d of entrar) {
    const { error } = await admin.from("departamento_lideres").insert({ departamento_id: d.id, perfil_id: alvo.id });
    if (error) {
      revalidatePath("/", "layout");
      return { erro: `${d.nome} já tem 2 líderes. Tire um deles antes.` };
    }
  }
  if (papel !== alvo.papel) {
    const { error } = await admin
      .from("perfis")
      .update({ papel, ...(papel === "anciao" || papel === "pastor" ? { pedido_anciao_em: null } : {}) })
      .eq("id", alvo.id);
    if (error) return { erro: "Não foi possível mudar o papel." };
  }
  revalidatePath("/", "layout");
  return {};
}

/** Membro escolhe os ministérios em que serve (só os próprios; RLS confere a igreja). */
export async function salvarMeusMinisterios(form: FormData): Promise<{ erro?: string }> {
  const { supabase, perfil } = await exigirPerfil();
  const escolhidos = [...new Set(form.getAll("ministerio_id").map(String))];
  if (!escolhidos.length && perfil.papel === "membro") return { erro: "Escolha pelo menos um ministério para acompanhar." };
  const atuais = await meusMinisterios(supabase, perfil.id);
  const sair = [...atuais].filter((id) => !escolhidos.includes(id));
  const entrar = escolhidos.filter((id) => !atuais.has(id));
  if (sair.length) await supabase.from("perfil_ministerios").delete().eq("perfil_id", perfil.id).in("departamento_id", sair);
  if (entrar.length) {
    const { error } = await supabase
      .from("perfil_ministerios")
      .insert(entrar.map((departamento_id) => ({ perfil_id: perfil.id, departamento_id })));
    if (error) return { erro: "Não foi possível salvar. Tente de novo." };
  }
  revalidatePath("/", "layout");
  return {};
}

export async function removerLider(form: FormData) {
  const { supabase, perfil } = await exigirPerfil();
  if (!ehLideranca(perfil)) return;
  await supabase
    .from("departamento_lideres")
    .delete()
    .eq("departamento_id", String(form.get("departamento_id")))
    .eq("perfil_id", String(form.get("perfil_id")));
  revalidatePath("/", "layout");
}

/** Guarda o aparelho em que a pessoa ativou as notificações. */
export async function salvarInscricaoPush(inscricao: {
  endpoint: string;
  keys?: { p256dh?: string; auth?: string };
  aparelho?: string;
}): Promise<{ ok: boolean; erro?: string }> {
  const { supabase, perfil } = await exigirPerfil();
  const { endpoint, keys } = inscricao;
  if (!endpoint?.startsWith("https://") || !keys?.p256dh || !keys?.auth) {
    console.error("Inscrição push incompleta", perfil.id, inscricao.aparelho, Boolean(endpoint), Boolean(keys?.p256dh));
    return { ok: false, erro: "o aparelho não enviou as chaves da notificação" };
  }
  // Mesmo aparelho com outra pessoa logada: a inscrição passa a ser de quem está logado agora.
  await supabaseAdmin().from("push_inscricoes").delete().eq("endpoint", endpoint).neq("perfil_id", perfil.id);
  const { error } = await supabase.from("push_inscricoes").upsert(
    {
      perfil_id: perfil.id,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      aparelho: inscricao.aparelho?.slice(0, 120) ?? null,
    },
    { onConflict: "endpoint" },
  );
  if (error) {
    console.error("Falha ao salvar inscrição push", perfil.id, inscricao.aparelho, error);
    return { ok: false, erro: `o servidor recusou (${error.code ?? error.message})` };
  }
  return { ok: true };
}

export async function removerInscricaoPush(endpoint: string): Promise<void> {
  const { supabase } = await exigirPerfil();
  await supabase.from("push_inscricoes").delete().eq("endpoint", endpoint);
}

/** Notificação de teste para os aparelhos da própria pessoa. */
export async function testarPush(): Promise<{ enviados: number }> {
  const { perfil } = await exigirPerfil();
  const enviados = await enviarPush([perfil.id], {
    titulo: "Notificações ativadas ✅",
    corpo: "É assim que você vai ser avisado quando alguém cadastrar uma programação.",
    url: "/",
    tag: "teste",
  });
  return { enviados };
}

// ---------------------------------------------------------------------------
// Escala de pregação (só o ancião responsável edita; garantido no RLS)
// ---------------------------------------------------------------------------

/**
 * Quem fica como responsável por um culto: o ancião da semana do rodízio (se tem conta),
 * mesmo quando outro ancião cadastra para ajudar; sem rodízio, quem cadastra.
 */
async function responsavelDoCulto(supabase: Awaited<ReturnType<typeof exigirPerfil>>["supabase"], data: string, eu: string) {
  const rodizio = await obterRodizio(supabase);
  return anciaoDaSemana(rodizio, data)?.perfil_id ?? eu;
}

export async function assumirCulto(form: FormData) {
  const { supabase, perfil } = await exigirPerfil();
  const data = String(form.get("data") ?? "");
  const culto = String(form.get("culto") ?? "");
  if (!ehLideranca(perfil) || !cultoValido(data, culto)) return;
  await supabase
    .from("escala_pregacao")
    .insert({ igreja_id: perfil.igreja_id, data, culto, anciao_id: await responsavelDoCulto(supabase, data, perfil.id) });
  revalidatePath("/escalas");
  redirect(`/escalas/${data}/${culto}`);
}

export interface EstadoPregacao {
  ok?: boolean;
  erro?: string;
}

export async function salvarPregacao(_anterior: EstadoPregacao, form: FormData): Promise<EstadoPregacao> {
  const { supabase, perfil } = await exigirPerfil();
  const id = texto(form, "id");
  const anciaoId = texto(form, "anciao_id") ?? perfil.id;
  if (!id) return { erro: "Dados inválidos." };
  const pregador = texto(form, "pregador_nome");

  const { data, error } = await supabase
    .from("escala_pregacao")
    .update({
      pregador_nome: pregador,
      observacoes: texto(form, "observacoes"),
      // Formulário simples: com pregador = definido; sem = a definir.
      status: pregador ? "confirmado" : "a_convidar",
      anciao_id: anciaoId,
      // Só o culto especial tem nome próprio (o campo nem aparece nos outros).
      ...(form.has("titulo") ? { titulo: texto(form, "titulo")?.slice(0, 80) ?? null } : {}),
    })
    .eq("id", id)
    .select("data, culto");
  if (error || !data?.length) {
    if (error) console.error("Falha ao salvar pregação", id, error);
    return { erro: "Só o ancião responsável por este culto pode alterar." };
  }
  revalidatePath("/escalas", "layout");
  // Depois de salvar, volta para a escala do mês.
  redirect(`/escalas?mes=${String(data[0].data).slice(0, 7)}`);
}

export async function liberarCulto(form: FormData) {
  const { supabase } = await exigirPerfil();
  const id = String(form.get("id"));
  const { data } = await supabase.from("escala_pregacao").delete().eq("id", id).select("data").maybeSingle();
  revalidatePath("/escalas", "layout");
  redirect(data ? `/escalas?mes=${String(data.data).slice(0, 7)}` : "/escalas");
}

// ---------------------------------------------------------------------------
// Escalas dos departamentos (equipe + dias). Permissão garantida no RLS:
// líder do departamento ou ancião/pastor.
// ---------------------------------------------------------------------------

/**
 * WhatsApp do associado em qualquer formato. Sem DDD, usa o do líder (ou o
 * mais comum na equipe). Devolve o número formatado ou uma mensagem de erro.
 */
async function whatsappDoAssociado(
  supabase: Awaited<ReturnType<typeof exigirPerfil>>["supabase"],
  perfil: { whatsapp: string | null },
  departamentoId: string,
  digitado: string | null,
) {
  let ddd = dddDe(perfil.whatsapp);
  if (!ddd && digitado) {
    const { data } = await supabase.rpc("contatos_da_equipe", { dep: departamentoId });
    const contagem = new Map<string, number>();
    for (const m of (data ?? []) as { whatsapp: string | null }[]) {
      const d = dddDe(m.whatsapp);
      if (d) contagem.set(d, (contagem.get(d) ?? 0) + 1);
    }
    ddd = [...contagem.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }
  return prepararWhatsapp(digitado, ddd);
}

/** E-mail opcional do associado: null se vazio, false se inválido. */
function emailDoAssociado(valor: string | null): string | null | false {
  const email = (valor ?? "").trim().toLowerCase();
  if (!email) return null;
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : false;
}

/** Dias da semana marcados no formulário do associado (nenhum = qualquer dia). */
function diasDisponiveis(form: FormData): number[] | null {
  const dias = [...new Set(form.getAll("dias").map(Number))].filter((n) => Number.isInteger(n) && n >= 0 && n <= 6).sort();
  // Só quarta, sábado e domingo são escolhidos; os três marcados = qualquer dia.
  return dias.length && ![0, 3, 6].every((d) => dias.includes(d)) ? dias : null;
}

export async function adicionarMembro(form: FormData): Promise<{ erro?: string }> {
  const { supabase, perfil } = await exigirPerfil();
  const departamentoId = texto(form, "departamento_id");
  const nome = texto(form, "nome");
  if (!departamentoId || !nome) return { erro: "Informe o nome." };
  const zap = await whatsappDoAssociado(supabase, perfil, departamentoId, texto(form, "whatsapp"));
  if (zap.erro) return { erro: zap.erro };
  const email = emailDoAssociado(texto(form, "email"));
  if (email === false) return { erro: "E-mail inválido." };
  const { error } = await supabase
    .from("departamento_membros")
    .insert({ departamento_id: departamentoId, nome, whatsapp: zap.valor, email, dias_disponiveis: diasDisponiveis(form) });
  if (error) return { erro: "Não foi possível adicionar. Só o líder do departamento (ou um ancião) pode mexer na equipe." };
  revalidatePath("/escalas", "layout");
  return {};
}

export async function editarMembro(form: FormData): Promise<{ erro?: string }> {
  const { supabase, perfil } = await exigirPerfil();
  const id = String(form.get("id"));
  const nome = texto(form, "nome");
  if (!nome) return { erro: "Informe o nome." };
  const { data: membro } = await supabase.from("departamento_membros").select("departamento_id").eq("id", id).maybeSingle();
  if (!membro) return { erro: "Associado não encontrado." };
  // A tela só pede o nome (WhatsApp e e-mail a pessoa põe na própria conta): sem o campo, não mexe no que já tinha.
  const contatos: { whatsapp?: string | null; email?: string | null } = {};
  if (form.has("whatsapp")) {
    const zap = await whatsappDoAssociado(supabase, perfil, membro.departamento_id, texto(form, "whatsapp"));
    if (zap.erro) return { erro: zap.erro };
    contatos.whatsapp = zap.valor;
  }
  if (form.has("email")) {
    const email = emailDoAssociado(texto(form, "email"));
    if (email === false) return { erro: "E-mail inválido." };
    contatos.email = email;
  }
  const { error } = await supabase
    .from("departamento_membros")
    .update({ nome, ...contatos, dias_disponiveis: diasDisponiveis(form) })
    .eq("id", id);
  if (error) return { erro: "Não foi possível salvar." };
  revalidatePath("/escalas", "layout");
  return {};
}

/** Mensagem padrão do aviso da escala (vazio = volta ao texto do sistema). Garantia no RLS. */
export async function salvarMensagemEscala(departamentoId: string, texto: string): Promise<{ erro?: string }> {
  const { supabase } = await exigirPerfil();
  const limpo = texto.trim().slice(0, 1000);
  const { error } = limpo
    ? await supabase.from("escala_mensagens").upsert({ departamento_id: departamentoId, texto: limpo })
    : await supabase.from("escala_mensagens").delete().eq("departamento_id", departamentoId);
  if (error) return { erro: "Só o líder do departamento (ou um ancião) pode mudar a mensagem." };
  revalidatePath("/escalas", "layout");
  return {};
}

export async function removerMembro(form: FormData) {
  const { supabase } = await exigirPerfil();
  // Desativa em vez de apagar, para não sumir das escalas antigas.
  await supabase
    .from("departamento_membros")
    .update({ ativo: false })
    .eq("id", String(form.get("id")));
  revalidatePath("/escalas", "layout");
}

export interface EstadoDiaEscala {
  ok?: boolean;
  erro?: string;
}

/** Cria ou atualiza os dados de um dia da escala (data, horário, título, observação). */
export async function salvarDiaEscala(_anterior: EstadoDiaEscala, form: FormData): Promise<EstadoDiaEscala> {
  const { supabase } = await exigirPerfil();
  const id = texto(form, "id");
  const departamentoId = texto(form, "departamento_id");
  const data = texto(form, "data");
  if (!departamentoId || !data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: "Informe a data." };
  const dados = {
    departamento_id: departamentoId,
    data,
    // Sem horário informado: o do culto do dia (quarta 20h, domingo 19h).
    horario: texto(form, "horario") ?? horarioDoCulto(data),
    titulo: texto(form, "titulo"),
    observacao: texto(form, "observacao"),
  };
  const salvo = id
    ? await supabase.from("escala_dias").update(dados).eq("id", id).select("id").single()
    : await supabase.from("escala_dias").insert(dados).select("id").single();
  if (salvo.error || !salvo.data) {
    console.error("Falha ao salvar dia da escala", salvo.error);
    return { erro: "Só o líder deste departamento (ou um ancião) pode alterar a escala." };
  }
  revalidatePath("/escalas", "layout");
  return { ok: true };
}

/** Arrastar (ou tocar) um nome num dia: coloca a pessoa na escala daquele dia. */
export async function adicionarPessoaDia(
  diaId: string,
  membroId: string,
  funcao: string | null = null,
): Promise<{ id?: string; erro?: string }> {
  const { supabase } = await exigirPerfil();
  const { count } = await supabase
    .from("escala_dia_pessoas")
    .select("id", { count: "exact", head: true })
    .eq("escala_dia_id", diaId);
  const { data, error } = await supabase
    .from("escala_dia_pessoas")
    .insert({ escala_dia_id: diaId, membro_id: membroId, ordem: count ?? 0, funcao: funcao?.trim().slice(0, 40) || null })
    .select("id")
    .single();
  if (error || !data) {
    console.error("Falha ao escalar pessoa", error);
    return { erro: "Não foi possível escalar. Só o líder deste departamento (ou um ancião) pode alterar." };
  }
  revalidatePath("/escalas", "layout");
  return { id: data.id as string };
}

export async function removerPessoaDia(id: string): Promise<void> {
  const { supabase } = await exigirPerfil();
  await supabase.from("escala_dia_pessoas").delete().eq("id", id);
  revalidatePath("/escalas", "layout");
}

/** Troca quem está escalado num dia (ex: a pessoa avisou que não pode). Recomeça o aviso. */
export async function trocarPessoaDia(id: string, membroId: string): Promise<{ erro?: string }> {
  const { supabase } = await exigirPerfil();
  const { data: atual } = await supabase.from("escala_dia_pessoas").select("escala_dia_id").eq("id", id).maybeSingle();
  if (!atual) return { erro: "Não encontrado." };
  const { count } = await supabase
    .from("escala_dia_pessoas")
    .select("id", { count: "exact", head: true })
    .eq("escala_dia_id", atual.escala_dia_id)
    .eq("membro_id", membroId);
  if (count) return { erro: "Essa pessoa já está neste dia." };
  const { data, error } = await supabase
    .from("escala_dia_pessoas")
    .update({
      membro_id: membroId,
      avisado_em: null,
      resposta: null,
      respondido_em: null,
      lembrete_enviado_em: null,
      conta_avisada_em: null,
    })
    .eq("id", id)
    .select("id");
  if (error || !data?.length)
    return { erro: "Não foi possível trocar. Só o líder deste departamento (ou um ancião) pode alterar." };
  revalidatePath("/escalas", "layout");
  return {};
}

export async function definirFuncaoPessoa(id: string, funcao: string): Promise<void> {
  const { supabase } = await exigirPerfil();
  await supabase
    .from("escala_dia_pessoas")
    .update({ funcao: funcao.trim() || null })
    .eq("id", id);
  revalidatePath("/escalas", "layout");
}

export async function avisoPessoa(id: string, avisado: boolean): Promise<void> {
  const { supabase } = await exigirPerfil();
  await supabase
    .from("escala_dia_pessoas")
    .update({ avisado_em: avisado ? new Date().toISOString() : null })
    .eq("id", id);
  revalidatePath("/escalas", "layout");
}

export async function excluirDiaEscala(form: FormData) {
  const { supabase } = await exigirPerfil();
  const { data } = await supabase
    .from("escala_dias")
    .delete()
    .eq("id", String(form.get("id")))
    .select("departamento_id, data")
    .maybeSingle();
  revalidatePath("/escalas", "layout");
  redirect(data ? `/escalas/d/${data.departamento_id}?mes=${String(data.data).slice(0, 7)}` : "/escalas");
}

/**
 * Soltar um nome num dia do calendário da escala: usa o dia da escala que já
 * existe nessa data (ou cria um) e coloca a pessoa nele.
 */
export async function escalarNaData(
  departamentoId: string,
  data: string,
  membroId: string,
  /** Música: "Mensagem musical" (sem função = Equipe de Louvor). */
  funcao: string | null = null,
): Promise<{ diaId?: string; pessoaId?: string; erro?: string }> {
  const { supabase } = await exigirPerfil();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: "Data inválida." };
  const negado = "Só o líder deste departamento (ou um ancião) pode alterar a escala.";

  const { data: existente } = await supabase
    .from("escala_dias")
    .select("id")
    .eq("departamento_id", departamentoId)
    .eq("data", data)
    .order("horario", { nullsFirst: true })
    .limit(1)
    .maybeSingle();
  let diaId = existente?.id as string | undefined;
  if (!diaId) {
    // Dia novo já com o horário do culto (quarta 20h, domingo 19h).
    const novo = await supabase
      .from("escala_dias")
      .insert({ departamento_id: departamentoId, data, horario: horarioDoCulto(data) })
      .select("id")
      .single();
    if (novo.error || !novo.data) {
      console.error("Falha ao criar dia da escala", novo.error);
      return { erro: negado };
    }
    diaId = novo.data.id as string;
  }
  const r = await adicionarPessoaDia(diaId, membroId, funcao);
  if (r.erro) return { erro: negado };
  return { diaId, pessoaId: r.id };
}

/** Música: grava quem canta a mensagem musical no dia (texto livre; cria o dia se precisar). */
export async function salvarMensagemMusical(
  departamentoId: string,
  data: string,
  nome: string,
): Promise<{ diaId?: string; erro?: string }> {
  const { supabase } = await exigirPerfil();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: "Data inválida." };
  const negado = "Só o líder deste departamento (ou um ancião) pode alterar a escala.";
  const valor = nome.replace(/\s+/g, " ").trim().slice(0, 120) || null;
  const { data: existente } = await supabase
    .from("escala_dias")
    .select("id")
    .eq("departamento_id", departamentoId)
    .eq("data", data)
    .order("horario", { nullsFirst: true })
    .limit(1)
    .maybeSingle();
  const r = existente
    ? await supabase.from("escala_dias").update({ mensagem_musical: valor }).eq("id", existente.id).select("id").single()
    : valor
      ? await supabase
          .from("escala_dias")
          .insert({ departamento_id: departamentoId, data, horario: horarioDoCulto(data), mensagem_musical: valor })
          .select("id")
          .single()
      : { data: null, error: null };
  if (r.error) {
    console.error("Falha ao salvar a mensagem musical", r.error);
    return { erro: negado };
  }
  revalidatePath("/escalas", "layout");
  revalidatePath("/culto", "layout");
  return { diaId: (r.data?.id as string | undefined) ?? undefined };
}

/**
 * Grava a escala automática (prévia aceita pelo líder): para cada data, cria o
 * dia se precisar e acrescenta as pessoas. RLS garante que só o líder do
 * departamento (ou um ancião) grava. Quem já estava no dia não é duplicado.
 */
export async function salvarEscalaSorteada(
  departamentoId: string,
  plano: { data: string; membros: string[] }[],
): Promise<{ erro?: string; escalados?: number }> {
  let escalados = 0;
  for (const { data, membros } of plano.slice(0, 200)) {
    for (const membroId of [...new Set(membros)].slice(0, 10)) {
      const r = await escalarNaData(departamentoId, data, membroId);
      if (r.erro && !escalados) return { erro: r.erro };
      if (!r.erro) escalados++;
    }
  }
  revalidatePath("/escalas", "layout");
  return { escalados };
}

/** Culto ainda sem responsável: quem cadastra o pregador já assume o culto. */
/**
 * Cadastro rápido do pregador (clicar no dia da escala de pregação). Se o culto
 * ainda não tem responsável, quem cadastra assume; se já é seu, atualiza.
 */
export async function definirPregador(_anterior: EstadoPregacao, form: FormData): Promise<EstadoPregacao> {
  const { supabase, perfil } = await exigirPerfil();
  if (!ehLideranca(perfil)) return { erro: "Só anciãos e o pastor podem cadastrar a pregação." };
  const data = String(form.get("data") ?? "");
  const culto = String(form.get("culto") ?? "");
  if (!cultoValido(data, culto)) return { erro: "Escolha o culto." };
  const pregador = texto(form, "pregador_nome");
  const titulo = culto === "especial" ? (texto(form, "titulo")?.slice(0, 80) ?? "Culto especial") : null;
  const dados = {
    pregador_nome: pregador,
    observacoes: texto(form, "observacoes"),
    status: pregador ? "confirmado" : "a_convidar",
    titulo,
    horario: texto(form, "horario"),
  } as const;

  const { data: existente } = await supabase
    .from("escala_pregacao")
    .select("id, anciao_id, anciao:perfis(nome)")
    .eq("data", data)
    .eq("culto", culto)
    .maybeSingle<{ id: string; anciao_id: string; anciao: { nome: string } | null }>();
  // Com rodízio, os anciãos se ajudam: qualquer um cadastra ou muda o pregador, e o culto fica com o ancião da semana.
  const rodizio = await obterRodizio(supabase);
  const comRodizio = Boolean(rodizio?.anciaos.length);
  if (existente && existente.anciao_id !== perfil.id && !comRodizio) {
    return { erro: `Este culto já é de ${existente.anciao?.nome ?? "outro ancião"}. Só ele pode mudar o pregador.` };
  }
  const { error } = existente
    ? await supabase.from("escala_pregacao").update(dados).eq("id", existente.id)
    : await supabase
        .from("escala_pregacao")
        .insert({ ...dados, igreja_id: perfil.igreja_id, data, culto, anciao_id: anciaoDaSemana(rodizio, data)?.perfil_id ?? perfil.id });
  if (error) {
    console.error("Falha ao definir pregador", error);
    return {
      erro:
        error.code === "23505" ? "Outro ancião acabou de assumir este culto. Recarregue a página." : "Não foi possível salvar.",
    };
  }
  revalidatePath("/escalas", "layout");
  return { ok: true };
}

export async function assumirComPregador(_anterior: EstadoPregacao, form: FormData): Promise<EstadoPregacao> {
  const { supabase, perfil } = await exigirPerfil();
  const data = String(form.get("data") ?? "");
  const culto = String(form.get("culto") ?? "");
  if (!ehLideranca(perfil)) return { erro: "Só anciãos e o pastor podem cadastrar a pregação." };
  if (!cultoValido(data, culto)) return { erro: "Culto inválido." };
  const pregador = texto(form, "pregador_nome");
  const { error } = await supabase.from("escala_pregacao").insert({
    igreja_id: perfil.igreja_id,
    data,
    culto,
    anciao_id: await responsavelDoCulto(supabase, data, perfil.id),
    pregador_nome: pregador,
    observacoes: texto(form, "observacoes"),
    status: pregador ? "confirmado" : "a_convidar",
    titulo: culto === "especial" ? (texto(form, "titulo")?.slice(0, 80) ?? "Culto especial") : null,
  });
  if (error) {
    console.error("Falha ao assumir culto", error);
    return {
      erro:
        error.code === "23505" ? "Outro ancião acabou de assumir este culto. Recarregue a página." : "Não foi possível salvar.",
    };
  }
  revalidatePath("/escalas", "layout");
  redirect(`/escalas?mes=${data.slice(0, 7)}`);
}

/**
 * Salva o programa do culto de sábado da igreja (cada igreja tem o seu).
 * Só anciãos/pastor; o RLS garante a igreja. As etapas ficam na ordem do
 * horário dentro de cada parte (Escola Sabatina, depois Culto).
 */
export async function salvarModeloCulto(etapas: EtapaCulto[]): Promise<{ erro?: string }> {
  const { supabase, perfil } = await exigirPerfil();
  if (!podeEditarCulto(perfil)) return { erro: "Você não tem permissão para mudar o programa do culto." };
  const { data: deps } = await supabase.from("departamentos").select("id");
  const validos = new Set((deps ?? []).map((d) => d.id as string));
  const limpas: EtapaCulto[] = etapas
    .slice(0, 120)
    .map((e, i) => {
      const fonte: EtapaCulto["fonte"] =
        e.fonte?.tipo === "pregacao"
          ? { tipo: "pregacao" }
          : e.fonte?.tipo === "departamento" && validos.has(e.fonte.departamento_id)
            ? {
                tipo: "departamento",
                departamento_id: e.fonte.departamento_id,
                funcao: e.fonte.funcao?.trim().slice(0, 40) || null,
              }
            : null;
      const dia: DiaPrograma = e.dia === "quarta" || e.dia === "domingo" ? e.dia : "sabado";
      return {
        id: String(e.id || `e${i + 1}`).slice(0, 20),
        dia,
        // Quarta e domingo não têm Escola Sabatina.
        parte: (e.parte === "escola" && dia === "sabado" ? "escola" : "culto") as EtapaCulto["parte"],
        titulo: String(e.titulo ?? "")
          .trim()
          .slice(0, 60),
        horario: /^\d{2}:\d{2}$/.test(e.horario ?? "") ? e.horario : null,
        fonte,
      };
    })
    .filter((e) => e.titulo);
  // Por dia; Escola Sabatina antes do Culto; dentro de cada parte, pelo horário (sem horário: fica onde estava).
  const ordenadas = (["sabado", "quarta", "domingo"] as const)
    .flatMap((dia) => (["escola", "culto"] as const).map((parte) => [dia, parte] as const))
    .flatMap(([dia, parte]) => {
      const lista = limpas.filter((e) => e.dia === dia && e.parte === parte);
      const comHora = lista.filter((e) => e.horario).sort((a, b) => a.horario!.localeCompare(b.horario!));
      return lista.map((e) => (e.horario ? comHora.shift()! : e));
    });
  const { error } = await supabase
    .from("culto_modelos")
    .upsert({ igreja_id: perfil.igreja_id, itens: ordenadas, atualizado_em: new Date().toISOString() });
  if (error) return { erro: "Não foi possível salvar o programa." };
  revalidatePath("/culto", "layout");
  return {};
}

/** Master escolhe quem edita o programa do culto (pessoas da igreja que está vendo). */
export async function definirEditorCulto(perfilId: string, pode: boolean): Promise<{ erro?: string }> {
  const { perfil } = await exigirPerfil();
  if (!perfil.master) return { erro: "Só o administrador escolhe quem edita o programa." };
  const admin = supabaseAdmin();
  const { data: alvo } = await admin.from("perfis").select("id, igreja_id").eq("id", perfilId).maybeSingle();
  if (!alvo || alvo.igreja_id !== perfil.igreja_id) return { erro: "Pessoa não encontrada nesta igreja." };
  const { error } = await admin.from("perfis").update({ edita_culto: pode }).eq("id", perfilId);
  if (error) return { erro: "Não foi possível salvar." };
  revalidatePath("/culto", "layout");
  return {};
}

// ---------------------------------------------------------------------------
// Classes gamificadas (fase 1: só o professor usa). Permissões no RLS
// (posso_coordenar_classes / posso_na_classe); aqui só montamos os dados.

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const TIPOS_CHAMADA = ["presenca", "biblia", "visitante"] as const;

export async function ativarClasses(form: FormData): Promise<void> {
  const { supabase, perfil } = await exigirPerfil();
  const dep = texto(form, "departamento_id");
  if (!dep) return;
  // Por enquanto, só no departamento dos adolescentes.
  const { data: d } = await supabase.from("departamentos").select("nome").eq("id", dep).maybeSingle();
  if (!d || !ehDepartamentoDeClasses(d.nome)) return;
  await supabase.from("classes_config").insert({ departamento_id: dep, igreja_id: perfil.igreja_id });
  revalidatePath("/", "layout");
}

export async function salvarConfigClasses(form: FormData): Promise<{ erro?: string }> {
  const { supabase } = await exigirPerfil();
  const dep = texto(form, "departamento_id");
  const num = (campo: string) => Math.min(1000, Math.max(0, Math.floor(Number(form.get(campo)) || 0)));
  const nomes = form.getAll("nivel_nome").map(String);
  const mins = form.getAll("nivel_min").map(Number);
  const niveis = normalizarNiveis(nomes.map((nome, i) => ({ nome, min: mins[i] ?? 0 })));
  const { error } = await supabase
    .from("classes_config")
    .update({ pontos_presenca: num("pontos_presenca"), pontos_biblia: num("pontos_biblia"), pontos_visitante: num("pontos_visitante"), niveis })
    .eq("departamento_id", dep ?? "");
  if (error) return { erro: "Não foi possível salvar. Só quem coordena o departamento pode mudar a pontuação." };
  revalidatePath("/classes", "layout");
  return {};
}

export async function criarClasse(form: FormData): Promise<void> {
  const { supabase, perfil } = await exigirPerfil();
  const dep = texto(form, "departamento_id");
  const nome = texto(form, "nome")?.slice(0, 60);
  if (!dep || !nome) return;
  await supabase.from("classes").insert({ departamento_id: dep, igreja_id: perfil.igreja_id, nome });
  revalidatePath("/classes", "layout");
}

export async function salvarClasse(form: FormData): Promise<void> {
  const { supabase } = await exigirPerfil();
  const id = texto(form, "id");
  const nome = texto(form, "nome")?.slice(0, 60);
  if (!id) return;
  if (nome) await supabase.from("classes").update({ nome }).eq("id", id);
  // Professores: substitui a lista pela marcada no formulário.
  if (form.has("professores_enviados")) {
    const escolhidos = [...new Set(form.getAll("professor").map(String).filter(Boolean))];
    await supabase.from("classe_professores").delete().eq("classe_id", id);
    if (escolhidos.length) await supabase.from("classe_professores").insert(escolhidos.map((perfil_id) => ({ classe_id: id, perfil_id })));
  }
  revalidatePath("/classes", "layout");
}

export async function adicionarAlunos(form: FormData): Promise<{ erro?: string }> {
  const { supabase, perfil } = await exigirPerfil();
  const classe = texto(form, "classe_id");
  // Um nome por linha: dá para colar a lista da classe de uma vez.
  const nomes = String(form.get("nomes") ?? "")
    .split(/\n|,|;/)
    .map((n) => n.replace(/\s+/g, " ").trim().slice(0, 80))
    .filter(Boolean);
  if (!classe || !nomes.length) return { erro: "Escreva pelo menos um nome." };
  const { error } = await supabase.from("alunos").insert(nomes.map((nome) => ({ classe_id: classe, igreja_id: perfil.igreja_id, nome })));
  if (error) return { erro: "Não foi possível cadastrar. Só professores da classe e a coordenação podem." };
  revalidatePath("/classes", "layout");
  return {};
}

export async function editarAluno(form: FormData): Promise<void> {
  const { supabase } = await exigirPerfil();
  const id = texto(form, "id");
  if (!id) return;
  const dados: { nome?: string; classe_id?: string; ativo?: boolean } = {};
  const nome = texto(form, "nome");
  if (nome) dados.nome = nome.slice(0, 80);
  const classe = texto(form, "classe_id");
  if (classe) dados.classe_id = classe;
  if (form.has("ativo")) dados.ativo = form.get("ativo") === "true";
  if (Object.keys(dados).length) await supabase.from("alunos").update(dados).eq("id", id);
  revalidatePath("/classes", "layout");
}

/** Chamada rápida: marca ou desmarca presença, Bíblia ou visitante de um aluno no dia. */
export async function marcarChamada(alunoId: string, classeId: string, data: string, tipo: string, marcado: boolean): Promise<{ erro?: string }> {
  const { supabase, perfil } = await exigirPerfil();
  if (!DATA_ISO.test(data) || !(TIPOS_CHAMADA as readonly string[]).includes(tipo)) return { erro: "Dados inválidos." };
  if (!marcado) {
    const { error } = await supabase.from("pontos_alunos").delete().eq("aluno_id", alunoId).eq("data", data).eq("tipo", tipo);
    return error ? { erro: "Não foi possível desmarcar." } : {};
  }
  const { data: classe } = await supabase.from("classes").select("departamento_id").eq("id", classeId).maybeSingle();
  const { data: config } = classe
    ? await supabase.from("classes_config").select("pontos_presenca, pontos_biblia, pontos_visitante").eq("departamento_id", classe.departamento_id).maybeSingle()
    : { data: null };
  if (!config) return { erro: "Classe não encontrada." };
  const pontos = tipo === "presenca" ? config.pontos_presenca : tipo === "biblia" ? config.pontos_biblia : config.pontos_visitante;
  // Insert simples: o índice único da chamada é parcial (não serve para upsert); já marcado (23505) conta como ok.
  const { error } = await supabase.from("pontos_alunos").insert({ aluno_id: alunoId, classe_id: classeId, igreja_id: perfil.igreja_id, data, tipo, pontos });
  if (error && error.code !== "23505") {
    console.error("Chamada: falha ao marcar", error);
    return { erro: "Não foi possível marcar. Só professores da classe e a coordenação podem." };
  }
  return {};
}

/** Pontos avulsos para um ou vários alunos de uma vez (ex: gincana). */
export async function lancarPontos(form: FormData): Promise<{ erro?: string; ok?: number }> {
  const { supabase, perfil } = await exigirPerfil();
  const classe = texto(form, "classe_id");
  const alunos = [...new Set(form.getAll("aluno_id").map(String).filter(Boolean))];
  const pontos = Math.trunc(Number(form.get("pontos")));
  const motivo = texto(form, "motivo")?.slice(0, 120) ?? null;
  const data = texto(form, "data") ?? hojeISO();
  if (!classe || !alunos.length) return { erro: "Escolha pelo menos um aluno." };
  if (!pontos || Math.abs(pontos) > 1000) return { erro: "Informe os pontos (de -1000 a 1000, sem zero)." };
  if (!motivo) return { erro: "Informe o motivo." };
  if (!DATA_ISO.test(data)) return { erro: "Data inválida." };
  const { error } = await supabase
    .from("pontos_alunos")
    .insert(alunos.map((aluno_id) => ({ aluno_id, classe_id: classe, igreja_id: perfil.igreja_id, data, tipo: "avulso", pontos, motivo })));
  if (error) return { erro: "Não foi possível lançar. Confira se os alunos são desta classe." };
  revalidatePath("/classes", "layout");
  return { ok: alunos.length };
}

export async function removerPonto(form: FormData): Promise<void> {
  const { supabase } = await exigirPerfil();
  const id = texto(form, "id");
  if (id) await supabase.from("pontos_alunos").delete().eq("id", id);
  revalidatePath("/classes", "layout");
}

/**
 * Líder ajusta os departamentos que lidera (como no cadastro, sem aprovação; o ancionato é avisado).
 * Identidade pela sessão; só departamentos da própria igreja; limite de 2 líderes no gatilho do banco.
 */
export async function salvarMeusDepartamentos(form: FormData): Promise<{ erro?: string }> {
  const { perfil } = await exigirPerfil();
  if (perfil.papel !== "lider") return { erro: "Só líderes escolhem departamentos aqui." };
  const admin = supabaseAdmin();
  const escolhidos = [...new Set(form.getAll("departamento_id").map(String))];
  const { data: daIgreja } = await admin.from("departamentos").select("id, nome").eq("igreja_id", perfil.igreja_id);
  const validos = (daIgreja ?? []).filter((d) => escolhidos.includes(d.id));
  if (!validos.length) return { erro: "Escolha pelo menos um departamento." };

  const { data: atuais } = await admin.from("departamento_lideres").select("departamento_id").eq("perfil_id", perfil.id);
  const tinha = new Set((atuais ?? []).map((x) => x.departamento_id as string));
  const fica = new Set(validos.map((d) => d.id));
  const sair = [...tinha].filter((id) => !fica.has(id));
  const entrar = validos.filter((d) => !tinha.has(d.id));

  const cheios: string[] = [];
  const entrou: string[] = [];
  for (const d of entrar) {
    const { error } = await admin.from("departamento_lideres").insert({ departamento_id: d.id, perfil_id: perfil.id });
    if (error) cheios.push(d.nome);
    else entrou.push(d.nome);
  }
  // Só tira depois de entrar, para nunca ficar sem departamento por causa de um cheio.
  if (sair.length && (entrou.length || !cheios.length)) {
    await admin.from("departamento_lideres").delete().eq("perfil_id", perfil.id).in("departamento_id", sair);
  }
  if (entrou.length) {
    after(() =>
      registrarNotificacao({
        igrejaId: perfil.igreja_id,
        tipo: "cadastro",
        titulo: `${perfil.nome} agora lidera ${entrou.join(", ")}`,
        corpo: "Escolhido pela própria pessoa em Minha conta.",
        url: "/departamentos#liderancas",
        autorId: perfil.id,
      }),
    );
  }
  revalidatePath("/", "layout");
  if (cheios.length) return { erro: `${cheios.join(", ")} já tem ${MAX_LIDERES} líderes. Fale com o ancionato.` };
  return {};
}
