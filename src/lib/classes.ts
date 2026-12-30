import type { NivelClasse, TipoPonto } from "./tipos";

/** Por enquanto as classes só existem no departamento dos adolescentes. */
export const ehDepartamentoDeClasses = (nome: string) => /adolesc/i.test(nome);

export const NIVEIS_PADRAO: NivelClasse[] = [
  { nome: "Iniciante", min: 0 },
  { nome: "Explorador", min: 101 },
  { nome: "Estudioso", min: 301 },
  { nome: "Discípulo", min: 601 },
  { nome: "Sábio", min: 1001 },
];

export const ROTULO_PONTO: Record<TipoPonto, string> = {
  presenca: "Presença",
  biblia: "Bíblia",
  visitante: "Visitante",
  avulso: "Pontos",
};

/** Níveis em ordem crescente, sem nomes vazios nem mínimos repetidos; o primeiro sempre começa em 0. */
export function normalizarNiveis(niveis: NivelClasse[] | null | undefined): NivelClasse[] {
  const limpos = (niveis ?? [])
    .map((n) => ({ nome: String(n.nome ?? "").trim().slice(0, 30), min: Math.max(0, Math.floor(Number(n.min) || 0)) }))
    .filter((n) => n.nome)
    .sort((a, b) => a.min - b.min)
    .filter((n, i, l) => i === 0 || n.min !== l[i - 1].min);
  if (!limpos.length) return NIVEIS_PADRAO;
  limpos[0] = { ...limpos[0], min: 0 };
  return limpos;
}

/** Nível do aluno pelos pontos do ano (número 1, 2, 3… e o que falta para o próximo). */
export function nivelDe(pontos: number, niveis: NivelClasse[]) {
  const lista = normalizarNiveis(niveis);
  let i = 0;
  while (i + 1 < lista.length && pontos >= lista[i + 1].min) i++;
  const proximo = lista[i + 1] ?? null;
  return { numero: i + 1, nome: lista[i].nome, proximo, faltam: proximo ? proximo.min - pontos : 0 };
}

/** Ranking: mais pontos primeiro; empate fica com a mesma posição, em ordem alfabética. */
export function ranking<T extends { nome: string; pontos: number }>(alunos: T[]): (T & { posicao: number })[] {
  const ordenados = [...alunos].sort((a, b) => b.pontos - a.pontos || a.nome.localeCompare(b.nome, "pt-BR"));
  let posicao = 0;
  return ordenados.map((a, i) => {
    if (i === 0 || a.pontos !== ordenados[i - 1].pontos) posicao = i + 1;
    return { ...a, posicao };
  });
}
