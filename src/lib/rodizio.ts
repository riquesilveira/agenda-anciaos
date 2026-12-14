import { somarDias } from "./datas";
import type { RodizioSemana } from "./tipos";

/** Sábado em que começa a semana de uma data (a semana do ancião vai de sábado a sexta). */
export function sabadoDaSemana(data: string): string {
  const dow = new Date(`${data}T12:00:00Z`).getUTCDay(); // 0 = domingo … 6 = sábado
  return somarDias(data, -((dow + 1) % 7));
}

const diasEntre = (de: string, ate: string) =>
  Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);

/** Quem é o ancião da semana que contém `data` (null antes do início ou sem rodízio). */
export function anciaoDaSemana(rodizio: Pick<RodizioSemana, "inicio" | "anciaos"> | null, data: string) {
  if (!rodizio?.anciaos.length) return null;
  const semanas = Math.floor(diasEntre(rodizio.inicio, sabadoDaSemana(data)) / 7);
  if (semanas < 0) return null;
  return rodizio.anciaos[semanas % rodizio.anciaos.length];
}

/** Próximas semanas do rodízio a partir de `data`: sábado de início e o ancião. */
export function proximasSemanas(rodizio: Pick<RodizioSemana, "inicio" | "anciaos"> | null, data: string, quantas: number) {
  const primeira = sabadoDaSemana(data < (rodizio?.inicio ?? data) ? rodizio!.inicio : data);
  return Array.from({ length: quantas }, (_, i) => {
    const sabado = somarDias(primeira, 7 * i);
    return { sabado, anciao: anciaoDaSemana(rodizio, sabado) };
  });
}
