import type { SupabaseClient } from "@supabase/supabase-js";
import type { Classe, ClassesConfig, Departamento, EscalaDia, MembroDepartamento, MinhaEscala, Perfil, Pregacao, Programacao, RodizioSemana } from "./tipos";

export async function listarDepartamentos(supabase: SupabaseClient) {
  const { data } = await supabase
    .from("departamentos")
    // !fkey: departamentos chega em perfis por dois caminhos (anciao_id e departamento_lideres)
    .select(
      "*, anciao:perfis!departamentos_anciao_id_fkey(id, nome), lideres:departamento_lideres(perfil_id, perfil:perfis(id, nome, email, whatsapp, papel, tratamento))",
    )
    .order("nome")
    .returns<Departamento[]>();
  return data ?? [];
}

export async function listarPerfis(supabase: SupabaseClient) {
  const { data } = await supabase.from("perfis").select("*").order("nome").returns<Perfil[]>();
  return data ?? [];
}

/**
 * Programações com pelo menos um dia entre `de` e `ate` (inclusive), com o
 * departamento. Inclui eventos de vários dias que começaram antes de `de`.
 */
export async function listarProgramacoes(supabase: SupabaseClient, de: string, ate: string) {
  const { data } = await supabase
    .from("programacoes")
    .select("*, departamento:departamentos(*)")
    .lte("data", ate)
    .or(`data.gte.${de},data_fim.gte.${de}`)
    .order("data")
    .order("hora_inicio", { nullsFirst: true })
    .returns<Programacao[]>();
  return data ?? [];
}

export async function nomeDaIgreja(supabase: SupabaseClient): Promise<string> {
  const { data } = await supabase.from("igrejas").select("nome").limit(1).maybeSingle();
  return data?.nome ?? "igreja";
}

/** Escala de pregação entre duas datas, com o ancião responsável. */
export async function listarEscala(supabase: SupabaseClient, de: string, ate: string) {
  const { data } = await supabase
    .from("escala_pregacao")
    .select("*, anciao:perfis(id, nome, papel, tratamento)")
    .gte("data", de)
    .lte("data", ate)
    .order("data")
    .returns<Pregacao[]>();
  return data ?? [];
}

/** Colunas da equipe que qualquer pessoa da igreja pode ler (WhatsApp e token não). */
const COLUNAS_MEMBRO = "id, departamento_id, nome, ativo, foto_url, lembretes_ativos_em, dias_disponiveis";

/**
 * Equipe do departamento. WhatsApp e link pessoal vêm de contatos_da_equipe(),
 * que só responde para quem pode editar o departamento; para os outros ficam null.
 */
export async function listarMembros(supabase: SupabaseClient, departamentoId: string) {
  const [{ data }, { data: contatos }] = await Promise.all([
    supabase
      .from("departamento_membros")
      .select(COLUNAS_MEMBRO)
      .eq("departamento_id", departamentoId)
      .eq("ativo", true)
      .order("nome")
      .returns<Omit<MembroDepartamento, "whatsapp" | "token">[]>(),
    supabase.rpc("contatos_da_equipe", { dep: departamentoId }),
  ]);
  const lista = (contatos ?? []) as { id: string; whatsapp: string | null; token: string; email: string | null }[];
  const porId = new Map(lista.map((c) => [c.id, c]));
  return (data ?? []).map((m) => ({
    ...m,
    whatsapp: porId.get(m.id)?.whatsapp ?? null,
    token: porId.get(m.id)?.token ?? null,
    email: porId.get(m.id)?.email ?? null,
  })) as MembroDepartamento[];
}

/** Dias da escala de um departamento entre duas datas, com as pessoas. */
export async function listarDiasEscala(supabase: SupabaseClient, departamentoId: string, de: string, ate: string) {
  const { data } = await supabase
    .from("escala_dias")
    .select(`*, pessoas:escala_dia_pessoas(*, membro:departamento_membros(${COLUNAS_MEMBRO}))`)
    .eq("departamento_id", departamentoId)
    .gte("data", de)
    .lte("data", ate)
    .order("data")
    .order("horario", { nullsFirst: true })
    .returns<EscalaDia[]>();
  return (data ?? []).map((d) => ({ ...d, pessoas: [...(d.pessoas ?? [])].sort((a, b) => a.ordem - b.ordem) }));
}

/** Departamentos que já usam escala (têm equipe cadastrada). */
export async function departamentosComEquipe(supabase: SupabaseClient): Promise<Set<string>> {
  const { data } = await supabase.from("departamento_membros").select("departamento_id").eq("ativo", true);
  return new Set((data ?? []).map((x) => x.departamento_id as string));
}

/** Departamentos que já criaram algo para a escala: equipe montada ou algum dia marcado. */
export async function departamentosComEscala(supabase: SupabaseClient): Promise<Set<string>> {
  const [dias, equipe] = await Promise.all([
    supabase.from("escala_dias").select("departamento_id"),
    departamentosComEquipe(supabase),
  ]);
  return new Set([...(dias.data ?? []).map((x) => x.departamento_id as string), ...equipe]);
}

/** Ministérios que a pessoa marcou (membros). RLS: cada um vê os próprios. */
export async function meusMinisterios(supabase: SupabaseClient, perfilId: string): Promise<Set<string>> {
  const { data } = await supabase.from("perfil_ministerios").select("departamento_id").eq("perfil_id", perfilId);
  return new Set((data ?? []).map((x) => x.departamento_id as string));
}

/** Rodízio do ancião da semana da igreja aberta (RLS: só a própria). */
export async function obterRodizio(supabase: SupabaseClient): Promise<RodizioSemana | null> {
  const { data } = await supabase.from("rodizio_semana").select("*").maybeSingle<RodizioSemana>();
  return data ?? null;
}

/** Algum ancião já cadastrou pregador na escala de pregação da igreja? (Sem isso, a aba fica oculta para quem não é do ancionato.) */
export async function temEscalaPregacao(supabase: SupabaseClient): Promise<boolean> {
  const { count } = await supabase
    .from("escala_pregacao")
    .select("id", { count: "exact", head: true })
    .not("pregador_nome", "is", null);
  return Boolean(count);
}

/**
 * Departamentos cuja escala a pessoa vê (abas de Escalas). Anciãos/pastor e
 * líderes: todos (undefined; o do líder vem primeiro, marcado "seu").
 * Participante: os que acompanha (Minha conta → Ministérios que acompanho).
 */
export async function escalasVisiveis(
  supabase: SupabaseClient,
  perfil: Pick<Perfil, "id" | "papel">,
): Promise<Set<string> | undefined> {
  if (perfil.papel !== "membro") return undefined;
  return meusMinisterios(supabase, perfil.id);
}

/**
 * Escalas em que a pessoa logada está (equipe ligada à conta pelo e-mail ou
 * WhatsApp; ver migration minhas_escalas). Sem a função no banco, volta vazio.
 */
export async function listarMinhasEscalas(supabase: SupabaseClient, de: string, ate: string): Promise<MinhaEscala[]> {
  const { data, error } = await supabase.rpc("minhas_escalas", { de, ate });
  if (error) return [];
  return (data ?? []) as MinhaEscala[];
}

/**
 * Classes que a pessoa usa: todas do departamento que ela coordena (edita o
 * departamento) e aquelas em que é professora. O RLS garante o mesmo.
 */
export async function carregarClasses(supabase: SupabaseClient, perfil: Pick<Perfil, "id" | "papel">) {
  const [{ data: configs }, { data: classes }, departamentos] = await Promise.all([
    supabase.from("classes_config").select("*").returns<ClassesConfig[]>(),
    supabase.from("classes").select("*, professores:classe_professores(perfil_id)").order("nome").returns<Classe[]>(),
    listarDepartamentos(supabase),
  ]);
  const lideranca = perfil.papel === "anciao" || perfil.papel === "pastor";
  const coordena = (dep: string) => lideranca || departamentos.some((d) => d.id === dep && d.lideres?.some((l) => l.perfil_id === perfil.id));
  const minhas = (classes ?? []).filter((c) => coordena(c.departamento_id) || c.professores?.some((p) => p.perfil_id === perfil.id));
  return { configs: configs ?? [], classes: classes ?? [], minhas, departamentos, coordena };
}
