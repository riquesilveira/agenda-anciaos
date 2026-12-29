import { dataLonga, horaCurta, somarDias } from "./datas";
import { normalizarWhatsapp } from "./resumo";
import type { EscalaDia } from "./tipos";

/** "hoje", "amanhã" ou "sábado, 5 de dezembro". */
export function quandoE(data: string, hoje: string): string {
  if (data === hoje) return "hoje";
  if (data === somarDias(hoje, 1)) return "amanhã";
  return dataLonga(data);
}

/**
 * Mensagem que o líder manda (do próprio WhatsApp) para quem está na escala.
 * Ex: "Olá, Pedro! Passando para lembrar que hoje é o seu dia na escala de
 * Música (Teclado): Culto Divino, às 9h. Conto com você! Ana – Música"
 */
export function mensagemAvisoEscala(opcoes: {
  nome: string;
  funcao: string | null;
  dia: Pick<EscalaDia, "data" | "horario" | "titulo">;
  departamento: string;
  hoje: string;
  /** Mensagem padrão escrita pelo líder (com marcadores). Vazio = texto do sistema. */
  modelo?: string | null;
}): string {
  const { nome, funcao, dia, departamento, hoje, modelo } = opcoes;
  if (modelo?.trim()) return aplicarModelo(modelo, { nome, funcao, dia, departamento, hoje });
  const detalhes = [dia.titulo, dia.horario ? `às ${horaCurta(dia.horario)}` : null].filter(Boolean).join(", ");
  return (
    `Olá, ${nome}! Passando para lembrar que ${quandoE(dia.data, hoje)} é o seu dia na escala de ${departamento}` +
    `${funcao ? ` (${funcao})` : ""}${detalhes ? `: ${detalhes}` : ""}. ` +
    `Conto com você!`
  );
}

const SEMANA_CURTA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/**
 * Escala do mês em texto para o WhatsApp: *negrito* nos dias, uma pessoa por
 * linha, _itálico_ no mês e no "a definir".
 */
export function textoEscalaWhatsapp(opcoes: {
  titulo: string; // "Escala de Música"
  emoji: string; // 🎵 / 📖
  marcador: string; // emoji antes de cada nome
  mes: string; // "Novembro de 2026"
  igreja: string;
  linhas: { data: string; titulo: string; nomes: string[] }[];
}): string {
  const { titulo, emoji, marcador, mes, igreja, linhas } = opcoes;
  const blocos = linhas.map((l) => {
    const d = new Date(`${l.data}T12:00:00`);
    const dia = `${SEMANA_CURTA[d.getDay()]}, ${l.data.slice(8)}/${l.data.slice(5, 7)}`;
    const cabeca = `🗓️ *${dia}*${l.titulo ? ` · ${l.titulo}` : ""}`;
    const nomes = l.nomes.length ? l.nomes.map((n) => `${marcador} ${n}`) : ["_a definir_"];
    return [cabeca, ...nomes].join("\n");
  });
  return [
    `${emoji} *${titulo.toUpperCase()}*`,
    `_${mes} · ${igreja}_`,
    "",
    ...(blocos.length ? blocos.flatMap((b, i) => (i ? ["", b] : [b])) : ["_Nenhum dia na escala deste mês._"]),
    "",
    "Qualquer imprevisto, me avise com antecedência. 🙏",
  ].join("\n");
}

export interface PendentesDoDepartamento {
  departamento: { id: string; nome: string; anciao_id: string | null };
  /** Perfis dos líderes (com login) do departamento. */
  lideres: string[];
  /** Nomes de quem está escalado e ainda não foi avisado. */
  pessoas: string[];
}

/**
 * Lembrete de véspera: para cada pessoa (líder do departamento ou, sem líder
 * com login, o ancião responsável), quantas pessoas ela precisa avisar amanhã.
 */
export function lembretesDeVespera(
  pendentes: PendentesDoDepartamento[],
  amanha: string,
): Map<string, { titulo: string; corpo: string; url: string; tag: string }> {
  const porPessoa = new Map<string, PendentesDoDepartamento[]>();
  for (const p of pendentes) {
    if (!p.pessoas.length) continue;
    const quem = responsaveisDoDepartamento(p.lideres, p.departamento.anciao_id);
    for (const id of quem) porPessoa.set(id, [...(porPessoa.get(id) ?? []), p]);
  }
  const saida = new Map<string, { titulo: string; corpo: string; url: string; tag: string }>();
  for (const [id, lista] of porPessoa) {
    const total = lista.reduce((n, p) => n + p.pessoas.length, 0);
    saida.set(id, {
      titulo: `Escala de amanhã: ${total} ${total === 1 ? "pessoa" : "pessoas"} para avisar`,
      corpo: lista.map((p) => `${p.departamento.nome}: ${p.pessoas.join(", ")}`).join("\n"),
      url: `/escalas/d/${lista[0].departamento.id}?mes=${amanha.slice(0, 7)}&dia=${amanha}`,
      tag: `vespera-${amanha}`,
    });
  }
  return saida;
}

/** Quem cuida da escala: os líderes com login ou, sem nenhum, o ancião responsável. */
export function responsaveisDoDepartamento(lideres: string[], anciaoId: string | null): string[] {
  return lideres.length ? lideres : anciaoId ? [anciaoId] : [];
}

/** Notificação automática para o associado na véspera do dia dele. */
export function lembreteAssociado(opcoes: {
  nome: string;
  dia: Pick<EscalaDia, "data" | "horario" | "titulo">;
  departamento: string;
  token: string;
  hoje: string;
}) {
  const { nome, dia, departamento, token, hoje } = opcoes;
  const detalhes = [dia.titulo, dia.horario ? `às ${horaCurta(dia.horario)}` : null].filter(Boolean).join(", ");
  const quando = quandoE(dia.data, hoje);
  return {
    titulo: `Escala de ${departamento}: ${quando}`,
    corpo: `Olá, ${nome}! ${maiusculaInicial(quando)} é o seu dia${detalhes ? `: ${detalhes}` : ""}. Toque para confirmar.`,
    url: `/m/${token}`,
    tag: `escala-${token}-${dia.data}`,
  };
}

/** Mensagem de WhatsApp com o link pessoal para o associado ativar os lembretes. */
export function mensagemLinkLembretes(nome: string, departamento: string, link: string): string {
  return (
    `Olá, ${nome}! Para receber no celular os lembretes da escala de ${departamento} ` +
    `(e confirmar os seus dias), abra este link e toque em "Ativar lembretes": ${link}`
  );
}

function maiusculaInicial(t: string) {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Marcadores que o líder pode usar na mensagem padrão. */
export const MARCADORES = [
  { chave: "{nome}", descricao: "nome da pessoa (ex: Pedro)" },
  { chave: "{quando}", descricao: "“hoje”, “amanhã” ou a data, conforme o dia em que você avisa" },
  { chave: "{data}", descricao: "sempre a data completa (ex: sábado, 12 de dezembro)" },
  { chave: "{horario}", descricao: "horário do dia, se tiver (ex: 9h)" },
  { chave: "{programacao}", descricao: "título do dia, se tiver (ex: Culto Divino)" },
  { chave: "{funcao}", descricao: "função da pessoa, se tiver (ex: Teclado)" },
  { chave: "{departamento}", descricao: "nome do departamento" },
] as const;

export const MODELO_SUGERIDO =
  "Olá, {nome}! Passando para lembrar que {quando} é o seu dia na escala de {departamento}, às {horario}. Conto com você! 🙏";

/** Troca os marcadores pelos dados do dia; marcador sem valor some sem deixar sobra. */
export function aplicarModelo(
  modelo: string,
  v: { nome: string; funcao: string | null; dia: Pick<EscalaDia, "data" | "horario" | "titulo">; departamento: string; hoje: string },
): string {
  const valores: Record<string, string> = {
    nome: v.nome,
    quando: quandoE(v.dia.data, v.hoje),
    data: dataLonga(v.dia.data),
    horario: v.dia.horario ? horaCurta(v.dia.horario) : "",
    programacao: v.dia.titulo ?? "",
    funcao: v.funcao ?? "",
    departamento: v.departamento,
  };
  return modelo
    .replace(/\{(\w+)\}/g, (todo, chave: string) => (chave.toLowerCase() in valores ? valores[chave.toLowerCase()] : todo))
    .replace(/,?\s*às\s*(?=[,.!?)]|$)/g, "") // "às {horario}" sem horário
    .replace(/\(\s*\)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .trim();
}

/**
 * Foto de cada associado vinda da conta da pessoa no sistema (quando ela tem
 * conta): casa pelo WhatsApp e, sem WhatsApp, pelo nome (só se for único).
 */
export function fotosDosMembros(
  membros: { id: string; nome: string; whatsapp: string | null }[],
  perfis: { nome: string; whatsapp: string | null; foto_url: string | null }[],
): Map<string, string> {
  const comFoto = perfis.filter((p) => p.foto_url);
  const porZap = new Map(comFoto.filter((p) => normalizarWhatsapp(p.whatsapp)).map((p) => [normalizarWhatsapp(p.whatsapp)!, p.foto_url!]));
  const chave = (n: string) => n.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const nomes = new Map<string, string[]>();
  const primeiros = new Map<string, string[]>();
  const primeiro = (n: string) => chave(n).split(/\s+/)[0];
  for (const p of comFoto) {
    nomes.set(chave(p.nome), [...(nomes.get(chave(p.nome)) ?? []), p.foto_url!]);
    primeiros.set(primeiro(p.nome), [...(primeiros.get(primeiro(p.nome)) ?? []), p.foto_url!]);
  }
  // Número repetido em mais de uma pessoa da equipe (ex: o líder pôs o próprio WhatsApp em vários)
  // não identifica ninguém: aí a foto só vem pelo nome.
  const usosDoZap = new Map<string, number>();
  for (const m of membros) {
    const z = normalizarWhatsapp(m.whatsapp);
    if (z) usosDoZap.set(z, (usosDoZap.get(z) ?? 0) + 1);
  }
  const saida = new Map<string, string>();
  for (const m of membros) {
    const z = normalizarWhatsapp(m.whatsapp);
    const zap = z && usosDoZap.get(z) === 1 ? z : null;
    const porNome = nomes.get(chave(m.nome));
    // Equipe cadastrada só com o primeiro nome ("Raul"): vale se só uma conta com foto tem esse primeiro nome.
    const soPrimeiro = chave(m.nome).split(/\s+/).length === 1 ? primeiros.get(chave(m.nome)) : undefined;
    const foto =
      (zap && porZap.get(zap)) ||
      (porNome?.length === 1 ? porNome[0] : undefined) ||
      (soPrimeiro?.length === 1 ? soPrimeiro[0] : undefined);
    if (foto) saida.set(m.id, foto);
  }
  return saida;
}

/**
 * Associado da equipe -> contas (perfis) da mesma igreja com o mesmo WhatsApp.
 * É assim que quem entrou como membro recebe no celular os avisos da própria escala.
 */
export function contasDosAssociados(
  associados: { id: string; whatsapp: string | null; igreja_id: string }[],
  perfis: { id: string; whatsapp: string | null; igreja_id: string }[],
): Map<string, string[]> {
  const porZap = new Map<string, string[]>();
  for (const p of perfis) {
    const zap = normalizarWhatsapp(p.whatsapp);
    if (!zap) continue;
    const chave = `${p.igreja_id}|${zap}`;
    porZap.set(chave, [...(porZap.get(chave) ?? []), p.id]);
  }
  const resultado = new Map<string, string[]>();
  for (const a of associados) {
    const zap = normalizarWhatsapp(a.whatsapp);
    const contas = zap ? porZap.get(`${a.igreja_id}|${zap}`) : undefined;
    if (contas?.length) resultado.set(a.id, contas);
  }
  return resultado;
}

/** Notificação para a conta de quem acabou de ser escalado. */
export function avisoEscalado(opcoes: {
  dia: Pick<EscalaDia, "data" | "horario" | "titulo">;
  departamento: { id: string; nome: string };
  funcao: string | null;
  hoje: string;
}) {
  const { dia, departamento, funcao, hoje } = opcoes;
  const detalhes = [dia.titulo, dia.horario ? `às ${horaCurta(dia.horario)}` : null, funcao].filter(Boolean).join(" · ");
  const quando = quandoE(dia.data, hoje);
  return {
    titulo: `Você está na escala de ${departamento.nome}`,
    corpo: `${maiusculaInicial(quando)}${detalhes ? `: ${detalhes}` : ""}.`,
    url: `/escalas/d/${departamento.id}?mes=${dia.data.slice(0, 7)}`,
    tag: `escalado-${departamento.id}-${dia.data}`,
  };
}

/** Lembrete da manhã do próprio dia (quarta e domingo, 7h): "Hoje você está na escala". */
export function avisoDoDia(opcoes: {
  dia: Pick<EscalaDia, "data" | "horario" | "titulo">;
  departamento: { id: string; nome: string };
  funcao: string | null;
}) {
  const { dia, departamento, funcao } = opcoes;
  const detalhes = [dia.titulo, dia.horario ? `às ${horaCurta(dia.horario)}` : null, funcao].filter(Boolean).join(" · ");
  return {
    titulo: `Hoje você está na escala de ${departamento.nome}`,
    corpo: detalhes ? `${detalhes}. Bom trabalho!` : "Bom trabalho!",
    url: `/escalas/d/${departamento.id}?mes=${dia.data.slice(0, 7)}`,
    tag: `hoje-${departamento.id}-${dia.data}`,
  };
}

/**
 * Programação que muda o culto do dia (Dia do Desbravador, Dia Mundial do
 * Jovem, Quarta do Poder…) e por isso aparece em destaque na escala dos
 * departamentos. Da igreja e do distrito: sempre. Da Associação: não as
 * reuniões e treinamentos de líderes, que não mexem no culto.
 */
const REUNIAO_DE_LIDERES =
  /encontro|treinamento|conc[ií]lio|reuni[aã]o|plant[aã]o|pastores|l[ií]deres|distritais|diretoria|colportor|convenç[aã]o|retorno das f[eé]rias|\bPGP\b|\bPAMP\b/i;
export function marcaODiaNaEscala(p: { origem: string; titulo: string }): boolean {
  return p.origem !== "associacao" || !REUNIAO_DE_LIDERES.test(p.titulo);
}

/**
 * Escala da Música: do calendário da Associação, só datas comemorativas e "dia/semana de"
 * (Páscoa, Dia das Mães, Semana Santa, 10 Dias de Clamor, Missão Calebe, Campori, feriados).
 * As programações da própria igreja aparecem sempre. O resto fica só na aba Programações.
 */
const DATA_COMEMORATIVA =
  /^(dias?|s[aá]bado|semana|domingo|\d+\s*dias|\d+º\s*s[aá]bado)\b|calebe|campori|p[aá]scoa|paix[aã]o|natal|tiradentes|carnaval|santa convoca[cç][aã]o/i;
export function dataComemorativa(p: { origem: string; titulo: string; fonte?: string | null }): boolean {
  if (p.origem !== "associacao") return true;
  if (REUNIAO_DE_LIDERES.test(p.titulo) || /anivers[aá]rio/i.test(p.titulo)) return false;
  return p.fonte?.toLowerCase() === "nacional" || DATA_COMEMORATIVA.test(p.titulo.trim());
}
