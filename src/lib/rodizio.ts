import { somarDias } from "./datas";
import type { RodizioSemana } from "./tipos";

/** Sábado em que começa a semana de uma data (a semana do ancião vai de sábado a sexta). */
export function sabadoDaSemana(data: string): string {
  const dow = new Date(`${data}T12:00:00Z`).getUTCDay(); // 0 = domingo … 6 = sábado
  return somarDias(data, -((dow + 1) % 7));
}

const diasEntre = (de: string, ate: string) =>
  Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);

/**
 * Cores do rodízio. Cada ancião tem a sua (guardada no rodízio); sem cor
 * escolhida, vai pela posição na lista. Na grade: contorno fino a 50% e fundo
 * bem fraco, sem espaço entre os dias da mesma semana; na legenda: o ponto. Classes inteiras (o Tailwind precisa vê-las).
 */
export const CORES_RODIZIO = {
  azul: { rotulo: "Azul", borda: "ring-blue-400/50", fundo: "bg-blue-50/50", ponto: "bg-blue-500" },
  verde: { rotulo: "Verde", borda: "ring-emerald-400/50", fundo: "bg-emerald-50/50", ponto: "bg-emerald-500" },
  vermelho: { rotulo: "Vermelho", borda: "ring-red-400/50", fundo: "bg-red-50/50", ponto: "bg-red-500" },
  amarelo: { rotulo: "Amarelo", borda: "ring-amber-400/50", fundo: "bg-amber-50/50", ponto: "bg-amber-400" },
  roxo: { rotulo: "Roxo", borda: "ring-violet-400/50", fundo: "bg-violet-50/50", ponto: "bg-violet-500" },
  laranja: { rotulo: "Laranja", borda: "ring-orange-400/50", fundo: "bg-orange-50/50", ponto: "bg-orange-500" },
  rosa: { rotulo: "Rosa", borda: "ring-pink-400/50", fundo: "bg-pink-50/50", ponto: "bg-pink-500" },
  cinza: { rotulo: "Cinza", borda: "ring-slate-400/50", fundo: "bg-slate-50/60", ponto: "bg-slate-500" },
} as const;
export type CorRodizio = keyof typeof CORES_RODIZIO;
const ORDEM_CORES = Object.keys(CORES_RODIZIO) as CorRodizio[];

export const ehCorRodizio = (cor: unknown): cor is CorRodizio => typeof cor === "string" && cor in CORES_RODIZIO;

/** Cor de um ancião do rodízio: a escolhida, ou a da posição na lista. */
export function corDoRodizio(item: { cor?: string | null }, indice: number) {
  return CORES_RODIZIO[ehCorRodizio(item.cor) ? item.cor : ORDEM_CORES[indice % ORDEM_CORES.length]];
}

/** Quem é o ancião da semana que contém `data` (null antes do início ou sem rodízio), com a posição dele na lista. */
export function anciaoDaSemana(rodizio: Pick<RodizioSemana, "inicio" | "anciaos"> | null, data: string) {
  if (!rodizio?.anciaos.length) return null;
  const semanas = Math.floor(diasEntre(rodizio.inicio, sabadoDaSemana(data)) / 7);
  if (semanas < 0) return null;
  const indice = semanas % rodizio.anciaos.length;
  return { ...rodizio.anciaos[indice], indice };
}

/** Próximas semanas do rodízio a partir de `data`: sábado de início e o ancião. */
export function proximasSemanas(rodizio: Pick<RodizioSemana, "inicio" | "anciaos"> | null, data: string, quantas: number) {
  const primeira = sabadoDaSemana(data < (rodizio?.inicio ?? data) ? rodizio!.inicio : data);
  return Array.from({ length: quantas }, (_, i) => {
    const sabado = somarDias(primeira, 7 * i);
    return { sabado, anciao: anciaoDaSemana(rodizio, sabado) };
  });
}
