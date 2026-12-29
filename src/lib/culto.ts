/**
 * Programa do culto de sábado. O modelo da igreja (culto_modelos) lista as
 * etapas; para um sábado, cada etapa ganha quem participa, tirado das escalas
 * que os líderes montaram (ou da escala de pregação). Funções puras.
 */
/** Primeiro dia em que o 7Líder mostra o culto (o calendário começa em janeiro/2027). */
export const PRIMEIRO_SABADO = "2027-01-02";

/** Dias de culto (0 = domingo … 6 = sábado) e o culto correspondente na escala de pregação. */
export const DIAS_DE_CULTO: Record<
  number,
  { culto: "sabado_manha" | "quarta" | "domingo_noite"; titulo: string; curto: string; inicio: string | null }
> = {
  6: { culto: "sabado_manha", titulo: "Culto de sábado", curto: "Sáb", inicio: null },
  0: { culto: "domingo_noite", titulo: "Culto de domingo", curto: "Dom", inicio: "19:00" },
  3: { culto: "quarta", titulo: "Culto de quarta", curto: "Qua", inicio: "20:00" },
};

/** Horário em que o culto da data começa (quarta 20h, domingo 19h); null nos outros dias e no sábado (vem do programa). */
export function horarioDoCulto(data: string): string | null {
  return DIAS_DE_CULTO[new Date(`${data}T12:00:00Z`).getUTCDay()]?.inicio ?? null;
}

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
export function modeloDoDia(departamentosComEscala: { id: string; nome: string }[], inicio: string | null = null): EtapaCulto[] {
  const musica = departamentosComEscala.filter((d) => normalizar(d.nome) === "musica");
  const outros = departamentosComEscala.filter((d) => normalizar(d.nome) !== "musica");
  const etapas: EtapaCulto[] = [
    ...musica.map((d) => ({
      id: `d-${d.id}`,
      parte: "culto" as const,
      titulo: "Louvor",
      fonte: { tipo: "departamento" as const, departamento_id: d.id },
    })),
    ...outros.map((d) => ({
      id: `d-${d.id}`,
      parte: "culto" as const,
      titulo: d.nome,
      fonte: { tipo: "departamento" as const, departamento_id: d.id },
    })),
    { id: "pregacao", parte: "culto", titulo: "Pregação", fonte: { tipo: "pregacao" } },
  ];
  // A primeira etapa marca o início do culto (quarta 20h, domingo 19h).
  return inicio && etapas.length ? [{ ...etapas[0], horario: inicio }, ...etapas.slice(1)] : etapas;
}

export type FonteEtapa = { tipo: "departamento"; departamento_id: string; funcao?: string | null } | { tipo: "pregacao" };

/** De qual culto é a etapa no programa da igreja (sem `dia`: sábado). */
export type DiaPrograma = "sabado" | "quarta" | "domingo";
export const DIAS_PROGRAMA: { dia: DiaPrograma; nome: string; culto: "sabado_manha" | "quarta" | "domingo_noite" }[] = [
  { dia: "sabado", nome: "Sábado", culto: "sabado_manha" },
  { dia: "quarta", nome: "Quarta", culto: "quarta" },
  { dia: "domingo", nome: "Domingo", culto: "domingo_noite" },
];
export const diaDoCulto = (culto: string): DiaPrograma => DIAS_PROGRAMA.find((d) => d.culto === culto)?.dia ?? "sabado";
export const diaDaEtapa = (e: { dia?: DiaPrograma | null }): DiaPrograma => e.dia ?? "sabado";
/** Etapas de um culto (sábado, quarta ou domingo) dentro do programa salvo da igreja. */
export const etapasDoDia = <T extends { dia?: DiaPrograma | null }>(itens: T[], dia: DiaPrograma) =>
  itens.filter((e) => diaDaEtapa(e) === dia);

export interface EtapaCulto {
  id: string;
  dia?: DiaPrograma | null;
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
    // Sem função escolhida: a etapa "Mensagem musical" pega quem está na Mensagem musical,
    // e as outras (Louvor, hinos…) pegam a Equipe de Louvor.
    const pessoas = filtro
      ? todas.filter((p) => p.funcao && normalizar(p.funcao).includes(filtro))
      : todas.filter((p) => ehMensagemMusical(p.funcao) === ehMensagemMusical(e.titulo));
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
    ["escola", "Lição", "09:20", dep("Escola Sabatina")],
    ["escola", "Hino final", "10:05", dep("Escola Sabatina")],
    ["escola", "Oração", "10:15", dep("Escola Sabatina")],
    ["culto", "Anúncios", "10:20", dep("Comunicação")],
    ["culto", "Adoração Infantil", "10:30", dep("Ministério da Criança")],
    ["culto", "Provai e vede", "10:40", dep("Mordomia")],
    ["culto", "Dízimos e ofertas", "10:45", dep("Mordomia")],
    ["culto", "Hinos do culto", "10:50", dep("Música")],
    ["culto", "Mensagem musical", "11:00", dep("Música")],
    ["culto", "Pregação", "11:05", { tipo: "pregacao" }],
    ["culto", "Mensagem musical", "11:45", dep("Música")],
    ["culto", "Música de despedida", "11:50", dep("Música")],
  ];
  return linhas.map(([parte, titulo, horario, fonte], i) => ({ id: `e${i + 1}`, parte, titulo, horario, fonte }));
}

/** "BOAS VINDAS E ORAÇÃO - ES" -> "Boas vindas e oração - ES" (texto todo em maiúsculas vira frase). */
function frase(t: string): string {
  const limpo = t.replace(/\s+/g, " ").trim();
  if (limpo !== limpo.toUpperCase()) return limpo;
  const PEQUENAS = new Set(["DE", "DA", "DO", "EM", "NO", "NA", "OS", "AS", "AO", "OU", "UM"]);
  const minusc = limpo
    .split(" ")
    .map((p) => (/^[A-ZÀ-Ú]{2}$/.test(p) && !PEQUENAS.has(p) ? p : p.toLowerCase()))
    .join(" ");
  return minusc.charAt(0).toUpperCase() + minusc.slice(1);
}

/** De qual escala vêm as pessoas de uma etapa, pelo nome dela (para o "Colar programa"). */
export function fonteSugerida(
  titulo: string,
  parte: EtapaCulto["parte"],
  departamentos: { id: string; nome: string }[],
): FonteEtapa | null {
  const t = normalizar(titulo);
  const dep = (chave: string): FonteEtapa | null => {
    const d = departamentos.find((x) => normalizar(x.nome).includes(chave));
    return d ? { tipo: "departamento", departamento_id: d.id } : null;
  };
  if (/sermao|pregacao|palavra de deus/.test(t)) return { tipo: "pregacao" };
  if (/louvor|musica|musical|hino|cantico/.test(t)) return dep("musica");
  if (/anuncio|aviso/.test(t)) return dep("comunica");
  if (/infantil|crianca/.test(t)) return dep("crianca");
  if (/provai|oferta|dizimo|mordomia/.test(t)) return dep("mordomia");
  if (/saude/.test(t)) return dep("saude");
  if (/video|sonoplast/.test(t)) return dep("sonoplast");
  return parte === "escola" ? dep("escola sabatina") : null;
}

/**
 * Lê um programa colado, uma etapa por linha: "08:50 Boas vindas e oração".
 * No sábado, uma linha sem horário com "Escola Sabatina" ou "Culto" muda a
 * parte (começa na Escola Sabatina); quarta e domingo são só "Culto".
 */
export function lerProgramaColado(texto: string, dia: DiaPrograma, departamentos: { id: string; nome: string }[]): EtapaCulto[] {
  let parte: EtapaCulto["parte"] = dia === "sabado" ? "escola" : "culto";
  const etapas: EtapaCulto[] = [];
  for (const linha of texto.split(/\r?\n/)) {
    const m = /^\s*(\d{1,2})\s*[:hH.]\s*(\d{2})\s*[-–—:]?\s*(.+?)\s*$/.exec(linha);
    if (!m) {
      const n = normalizar(linha);
      if (dia === "sabado" && n.includes("escola sabatina")) parte = "escola";
      else if (dia === "sabado" && /\bculto\b/.test(n)) parte = "culto";
      continue;
    }
    const hora = Number(m[1]);
    const minuto = Number(m[2]);
    if (hora > 23 || minuto > 59) continue;
    const titulo = frase(m[3]).slice(0, 60);
    etapas.push({
      id: `${dia[0]}${etapas.length + 1}`,
      dia,
      parte,
      titulo,
      horario: `${String(hora).padStart(2, "0")}:${String(minuto).padStart(2, "0")}`,
      fonte: fonteSugerida(titulo, parte, departamentos),
    });
  }
  return etapas;
}

/** Na escala da Música, quem canta a mensagem musical fica com esta função (o resto é a Equipe de Louvor). */
export const FUNCAO_MENSAGEM = "Mensagem musical";
export const ehMensagemMusical = (texto: string | null | undefined) => normalizar(texto ?? "").includes("mensagem musical");
/** Departamento de Música (tem as áreas Equipe de Louvor e Mensagem musical). */
export const ehMusica = (nome: string) => normalizar(nome) === "musica";
