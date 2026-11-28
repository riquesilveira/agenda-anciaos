import { expect, it } from "vitest";
import { porDoSol } from "../por-do-sol";

const hm = (min: number) => `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;

it("pôr do sol em Londrina (horário de Brasília)", () => {
  const dez = porDoSol("2026-12-19"); // verão: perto das 19h
  const jun = porDoSol("2027-06-19"); // inverno: perto das 17h40
  expect(dez, hm(dez)).toBeGreaterThanOrEqual(18 * 60 + 50);
  expect(dez, hm(dez)).toBeLessThanOrEqual(19 * 60 + 10);
  expect(jun, hm(jun)).toBeGreaterThanOrEqual(17 * 60 + 30);
  expect(jun, hm(jun)).toBeLessThanOrEqual(17 * 60 + 55);
});
