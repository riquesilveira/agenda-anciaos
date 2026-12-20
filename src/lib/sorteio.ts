/**
 * Escala automática: completa os dias escolhidos com a equipe, de forma
 * equilibrada. Regras, em ordem: ninguém duas vezes no mesmo dia; quem tem
 * menos escalas no mês vai primeiro; evita a mesma pessoa em dias seguidos
 * da lista; empates são sorteados. Quem já está escalado num dia continua e
 * conta para o equilíbrio. Função pura (o sorteio vem de `aleatorio`).
 */
export function sortearEscala(opcoes: {
  datas: string[];
  membros: string[];
  /** Pessoas por dia: um número para todos ou um por data (ex: sábado 6, domingo 3). */
  porDia: number | ((data: string) => number);
  /** Quem já está em cada data (fica e conta no equilíbrio). */
  jaEscalados?: Map<string, string[]>;
  /** Quem pode servir em cada data (dias disponíveis do associado). Sem isso, todos podem. */
  disponivel?: (membro: string, data: string) => boolean;
  aleatorio?: () => number;
}): Map<string, string[]> {
  const { membros, aleatorio = Math.random } = opcoes;
  const quantos = typeof opcoes.porDia === "function" ? opcoes.porDia : () => opcoes.porDia as number;
  const datas = [...opcoes.datas].sort();
  const ja = opcoes.jaEscalados ?? new Map<string, string[]>();
  const vezes = new Map(membros.map((m) => [m, 0]));
  for (const lista of ja.values()) for (const m of lista) if (vezes.has(m)) vezes.set(m, vezes.get(m)! + 1);

  const plano = new Map<string, string[]>();
  let anterior: string[] = [];
  for (const data of datas) {
    const jaNoDia = (ja.get(data) ?? []).filter((m) => vezes.has(m));
    const novos: string[] = [];
    const faltam = Math.max(0, Math.min(quantos(data), membros.length) - jaNoDia.length);
    for (let i = 0; i < faltam; i++) {
      const livres = membros.filter((m) => !jaNoDia.includes(m) && !novos.includes(m) && (opcoes.disponivel?.(m, data) ?? true));
      if (!livres.length) break;
      const descansados = livres.filter((m) => !anterior.includes(m));
      const candidatos = descansados.length ? descansados : livres;
      const menor = Math.min(...candidatos.map((m) => vezes.get(m)!));
      const empatados = candidatos.filter((m) => vezes.get(m) === menor);
      const escolhido = empatados[Math.floor(aleatorio() * empatados.length)];
      novos.push(escolhido);
      vezes.set(escolhido, vezes.get(escolhido)! + 1);
    }
    if (novos.length) plano.set(data, novos);
    anterior = [...jaNoDia, ...novos];
  }
  return plano;
}

/** Datas do mês (yyyy-MM) que caem nos dias da semana escolhidos (0 = domingo), a partir de `desde`. */
export function datasDoMes(mes: string, diasDaSemana: number[], desde: string): string[] {
  const [a, m] = mes.split("-").map(Number);
  const total = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const saida: string[] = [];
  for (let d = 1; d <= total; d++) {
    const data = `${mes}-${String(d).padStart(2, "0")}`;
    if (data < desde) continue;
    if (diasDaSemana.includes(new Date(`${data}T12:00:00Z`).getUTCDay())) saida.push(data);
  }
  return saida;
}

/** Até quantos meses a escala automática sorteia de uma vez. */
export const MESES_AUTOMATICA = 6;

/** O mês e os seguintes: mesesSeguintes("2027-11", 3) = ["2027-11", "2027-12", "2028-01"]. */
export function mesesSeguintes(mes: string, quantos: number): string[] {
  const [a, m] = mes.split("-").map(Number);
  return Array.from({ length: quantos }, (_, i) => {
    const d = new Date(Date.UTC(a, m - 1 + i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

/** O associado pode servir nesta data? (sem dias marcados = qualquer dia) */
export function podeNoDia(diasDisponiveis: number[] | null | undefined, data: string): boolean {
  return !diasDisponiveis?.length || diasDisponiveis.includes(new Date(`${data}T12:00:00Z`).getUTCDay());
}
