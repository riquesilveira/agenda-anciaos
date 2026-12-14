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
 * Cores do rodízio, pela posição na lista: o fundo pinta os dias da semana do
 * ancião na grade; o ponto vai na legenda. Classes inteiras (o Tailwind precisa vê-las).
 */
export const CORES_RODIZIO = [
  { fundo: "bg-amber-100", ponto: "bg-amber-400" },
  { fundo: "bg-sky-100", ponto: "bg-sky-400" },
  { fundo: "bg-emerald-100", ponto: "bg-emerald-400" },
  { fundo: "bg-rose-100", ponto: "bg-rose-400" },
  { fundo: "bg-violet-100", ponto: "bg-violet-400" },
  { fundo: "bg-orange-100", ponto: "bg-orange-400" },
  { fundo: "bg-teal-100", ponto: "bg-teal-400" },
  { fundo: "bg-lime-100", ponto: "bg-lime-400" },
] as const;

export const corDoRodizio = (indice: number) => CORES_RODIZIO[indice % CORES_RODIZIO.length];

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
