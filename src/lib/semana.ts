import { horaCurta } from "./datas";

const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const diaCurto = (data: string) => `${SEMANA[new Date(`${data}T12:00:00`).getDay()]} ${Number(data.slice(8))}`;

/**
 * Notificação de sexta ao pôr do sol para o ancião da semana (rodízio): pregadores
 * e programações de sábado a sexta (cultos de sábado, domingo e quarta).
 */
export function mensagemSemanaAnciao(opcoes: {
  nome: string;
  inicio: string; // sábado (yyyy-MM-dd)
  pregacoes: { data: string; pregador: string | null }[];
  programacoes: { data: string; titulo: string; hora: string | null }[];
}) {
  const { nome, inicio, pregacoes, programacoes } = opcoes;
  const primeiroNome = nome.trim().split(/\s+/)[0];
  const linhas = ["Sua semana começa amanhã."];
  if (pregacoes.length) {
    linhas.push(`Pregadores: ${pregacoes.map((p) => `${diaCurto(p.data)} · ${p.pregador ?? "a definir"}`).join("; ")}.`);
  }
  if (programacoes.length) {
    const primeiras = programacoes
      .slice(0, 3)
      .map((p) => `${diaCurto(p.data)}${p.hora ? ` ${horaCurta(p.hora)}` : ""} ${p.titulo}`)
      .join("; ");
    const resto = programacoes.length > 3 ? ` e mais ${programacoes.length - 3}` : "";
    linhas.push(`Programações: ${primeiras}${resto}.`);
  }
  return {
    titulo: `Feliz semana, ${primeiroNome}! 🙏`,
    corpo: linhas.join("\n"),
    url: `/semana?inicio=${inicio}`,
    tag: `semana-${inicio}`,
  };
}
