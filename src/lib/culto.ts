/**
 * Programa do culto de sábado. O modelo da igreja (culto_modelos) lista as
 * etapas; para um sábado, cada etapa ganha quem participa, tirado das escalas
 * que os líderes montaram (ou da escala de pregação). Funções puras.
 */
/** Primeiro sábado em que o 7Líder mostra o culto (o calendário começa em janeiro/2027). */
export const PRIMEIRO_SABADO = "2027-01-02";

/** Próximo culto (sábado) a partir de hoje: o próprio dia, se for sábado; nunca antes do PRIMEIRO_SABADO. */
export function proximoCulto(hoje: string): string {
  const dow = new Date(`${hoje}T12:00:00Z`).getUTCDay();
  const d = new Date(`${hoje}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + ((6 - dow + 7) % 7));
  const sabado = d.toISOString().slice(0, 10);
  return sabado < PRIMEIRO_SABADO ? PRIMEIRO_SABADO : sabado;
}

/** Primeiro sábado de um mês (yyyy-MM), nunca antes do PRIMEIRO_SABADO. */
export function primeiroSabado(mes: string): string {
  const dow = new Date(`${mes}-01T12:00:00Z`).getUTCDay();
  const data = `${mes}-${String(1 + ((6 - dow + 7) % 7)).padStart(2, "0")}`;
  return data < PRIMEIRO_SABADO ? PRIMEIRO_SABADO : data;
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
    ["escola", "Abertura da Escola Sabatina", null, dep("Escola Sabatina")],
    ["escola", "Hino inicial", null, dep("Escola Sabatina")],
    ["escola", "Lição", null, dep("Escola Sabatina")],
    ["escola", "Hino final", null, dep("Escola Sabatina")],
    ["escola", "Oração", null, dep("Escola Sabatina")],
    ["culto", "Anúncios", null, dep("Comunicação")],
    ["culto", "Adoração Infantil", null, dep("Ministério da Criança")],
    ["culto", "Provai e vede", null, dep("Mordomia")],
    ["culto", "Dízimos e ofertas", null, dep("Mordomia")],
    ["culto", "Hinos do culto (2)", null, dep("Música")],
    ["culto", "Mensagem musical", null, dep("Música")],
    ["culto", "Pregação", null, { tipo: "pregacao" }],
    ["culto", "Mensagem musical", null, dep("Música")],
    ["culto", "Música de despedida", null, dep("Música")],
  ];
  return linhas.map(([parte, titulo, horario, fonte], i) => ({ id: `e${i + 1}`, parte, titulo, horario, fonte }));
}
