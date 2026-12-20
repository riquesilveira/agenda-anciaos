/**
 * Programa do culto de sábado. O modelo da igreja (culto_modelos) lista as
 * etapas; para um sábado, cada etapa ganha quem participa, tirado das escalas
 * que os líderes montaram (ou da escala de pregação). Funções puras.
 */
/** Primeiro dia em que o 7Líder mostra o culto (o calendário começa em janeiro/2027). */
export const PRIMEIRO_SABADO = "2027-01-02";

/** Dias de culto (0 = domingo … 6 = sábado) e o culto correspondente na escala de pregação. */
export const DIAS_DE_CULTO: Record<number, { culto: "sabado_manha" | "quarta" | "domingo_noite"; titulo: string; curto: string }> = {
  6: { culto: "sabado_manha", titulo: "Culto de sábado", curto: "Sáb" },
  0: { culto: "domingo_noite", titulo: "Culto de domingo", curto: "Dom" },
  3: { culto: "quarta", titulo: "Culto de quarta", curto: "Qua" },
};

const diaDaSemana = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay();

/** É dia de culto (quarta, sábado ou domingo) a partir de janeiro/2027? */
export const ehDiaDeCulto = (d: string) => d >= PRIMEIRO_SABADO && diaDaSemana(d) in DIAS_DE_CULTO;

/** Dados do culto de uma data (título e culto na escala de pregação). */
export const cultoDaData = (d: string) => DIAS_DE_CULTO[diaDaSemana(d)];

function somar(d: string, dias: number) {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + dias);
  return x.toISOString().slice(0, 10);
}

/** Próximo culto a partir de hoje (o próprio dia, se houver culto hoje). */
export function proximoCulto(hoje: string): string {
  const inicio = hoje < PRIMEIRO_SABADO ? PRIMEIRO_SABADO : hoje;
  for (let k = 0; k < 7; k++) if (ehDiaDeCulto(somar(inicio, k))) return somar(inicio, k);
  return inicio;
}

/** Dias de culto de um mês (yyyy-MM). */
export function cultosDoMes(mes: string): string[] {
  const [a, m] = mes.split("-").map(Number);
  const total = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return Array.from({ length: total }, (_, k) => `${mes}-${String(k + 1).padStart(2, "0")}`).filter(ehDiaDeCulto);
}

/** Primeiro culto de um mês (para trocar de mês). */
export const primeiroSabado = (mes: string) => cultosDoMes(mes)[0] ?? PRIMEIRO_SABADO;

/**
 * Quarta e domingo: sem modelo fixo; as etapas são as escalas do dia (Música
 * primeiro, como "Louvor") e a pregação daquele culto.
 */
export function modeloDoDia(departamentosComEscala: { id: string; nome: string }[]): EtapaCulto[] {
  const musica = departamentosComEscala.filter((d) => normalizar(d.nome) === "musica");
  const outros = departamentosComEscala.filter((d) => normalizar(d.nome) !== "musica");
  return [
    ...musica.map((d) => ({ id: `d-${d.id}`, parte: "culto" as const, titulo: "Louvor", fonte: { tipo: "departamento" as const, departamento_id: d.id } })),
    ...outros.map((d) => ({ id: `d-${d.id}`, parte: "culto" as const, titulo: d.nome, fonte: { tipo: "departamento" as const, departamento_id: d.id } })),
    { id: "pregacao", parte: "culto", titulo: "Pregação", fonte: { tipo: "pregacao" } },
  ];
}

export type FonteEtapa =
  | { tipo: "departamento"; departamento_id: string; funcao?: string | null }
  | { tipo: "pregacao" };

export interface EtapaCulto {
  id: string;
  parte: "escola" | "culto";
  titulo: string;
  horario?: string | null; // "08:50"
  fonte?: FonteEtapa | null;
}

export interface PessoaNaEtapa {
  nome: string;
  funcao: string | null;
  foto_url?: string | null;
}

export interface EtapaMontada extends EtapaCulto {
  pessoas: PessoaNaEtapa[];
  /** Nome do departamento de onde vêm as pessoas (ou "Escala de pregação"). */
  origem: string | null;
  /** A etapa tem fonte, mas ninguém escalado ainda. */
  semNinguem: boolean;
}

const normalizar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/** Monta as etapas de um sábado com as pessoas de cada escala. */
export function montarPrograma(
  etapas: EtapaCulto[],
  dados: {
    /** Pessoas escaladas no dia, por departamento. */
    escalas: Map<string, PessoaNaEtapa[]>;
    nomeDepartamento: Map<string, string>;
    pregador?: { nome: string; tema?: string | null } | null;
  },
): EtapaMontada[] {
  return etapas.map((e) => {
    if (!e.fonte) return { ...e, pessoas: [], origem: null, semNinguem: false };
    if (e.fonte.tipo === "pregacao") {
      const pessoas = dados.pregador ? [{ nome: dados.pregador.nome, funcao: dados.pregador.tema ?? null }] : [];
      return { ...e, pessoas, origem: "Escala de pregação", semNinguem: !pessoas.length };
    }
    const { departamento_id, funcao } = e.fonte;
    const todas = dados.escalas.get(departamento_id) ?? [];
    const filtro = funcao ? normalizar(funcao) : null;
    const pessoas = filtro ? todas.filter((p) => p.funcao && normalizar(p.funcao).includes(filtro)) : todas;
    return { ...e, pessoas, origem: dados.nomeDepartamento.get(departamento_id) ?? null, semNinguem: !pessoas.length };
  });
}

/** Modelo padrão (sábado), ligando cada etapa ao departamento pelo nome. */
export function modeloPadrao(departamentos: { id: string; nome: string }[]): EtapaCulto[] {
  const dep = (nome: string): FonteEtapa | null => {
    const d = departamentos.find((x) => normalizar(x.nome) === normalizar(nome));
    return d ? { tipo: "departamento", departamento_id: d.id } : null;
  };
  const linhas: [EtapaCulto["parte"], string, string | null, FonteEtapa | null][] = [
    ["escola", "Louvor", "08:50", dep("Música")],
    ["escola", "Abertura da Escola Sabatina", "09:00", dep("Escola Sabatina")],
    ["escola", "Hino inicial", "09:05", dep("Escola Sabatina")],
    ["escola", "Lição", "09:10", dep("Escola Sabatina")],
    ["escola", "Hino final", "10:10", dep("Escola Sabatina")],
    ["escola", "Oração", "10:15", dep("Escola Sabatina")],
    ["culto", "Anúncios", "10:20", dep("Comunicação")],
    ["culto", "Adoração Infantil", "10:30", dep("Ministério da Criança")],
    ["culto", "Provai e vede", "10:40", dep("Mordomia")],
    ["culto", "Dízimos e ofertas", "10:45", dep("Mordomia")],
    ["culto", "Hinos do culto (2)", "10:50", dep("Música")],
    ["culto", "Mensagem musical", "11:00", dep("Música")],
    ["culto", "Pregação", "11:05", { tipo: "pregacao" }],
    ["culto", "Mensagem musical", "11:45", dep("Música")],
    ["culto", "Música de despedida", "11:50", dep("Música")],
  ];
  return linhas.map(([parte, titulo, horario, fonte], i) => ({ id: `e${i + 1}`, parte, titulo, horario, fonte }));
}
