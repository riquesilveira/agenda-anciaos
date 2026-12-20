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
 * escolhida, vai pela posição na lista. Na grade: só o contorno fino a 80% (fundo branco), sem espaço entre os dias da mesma semana; ao passar o mouse, a semana acende com a cor a 20% e o dia sob o mouse fica mais forte (`rgb`); na legenda: o ponto. Classes inteiras (o Tailwind precisa vê-las).
 */
export const CORES_RODIZIO = {
  azul: { rotulo: "Azul", borda: "sm:ring-blue-400/80", fundo: "bg-white", rgb: "96 165 250", ponto: "bg-blue-500" },
  verde: { rotulo: "Verde", borda: "sm:ring-emerald-400/80", fundo: "bg-white", rgb: "52 211 153", ponto: "bg-emerald-500" },
  vermelho: { rotulo: "Vermelho", borda: "sm:ring-red-400/80", fundo: "bg-white", rgb: "248 113 113", ponto: "bg-red-500" },
  amarelo: { rotulo: "Amarelo", borda: "sm:ring-amber-400/80", fundo: "bg-white", rgb: "251 191 36", ponto: "bg-amber-400" },
  roxo: { rotulo: "Roxo", borda: "sm:ring-violet-400/80", fundo: "bg-white", rgb: "167 139 250", ponto: "bg-violet-500" },
  laranja: { rotulo: "Laranja", borda: "sm:ring-orange-400/80", fundo: "bg-white", rgb: "251 146 60", ponto: "bg-orange-500" },
  rosa: { rotulo: "Rosa", borda: "sm:ring-pink-400/80", fundo: "bg-white", rgb: "244 114 182", ponto: "bg-pink-500" },
  cinza: { rotulo: "Cinza", borda: "sm:ring-slate-400/80", fundo: "bg-white", rgb: "148 163 184", ponto: "bg-slate-500" },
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
