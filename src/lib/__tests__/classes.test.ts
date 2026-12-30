import { describe, expect, it } from "vitest";
import { nivelDe, normalizarNiveis, ranking, NIVEIS_PADRAO } from "@/lib/classes";

describe("nivelDe", () => {
  it("usa as faixas do ano", () => {
    expect(nivelDe(0, NIVEIS_PADRAO)).toMatchObject({ numero: 1, nome: "Iniciante", faltam: 101 });
    expect(nivelDe(100, NIVEIS_PADRAO)).toMatchObject({ numero: 1, faltam: 1 });
    expect(nivelDe(101, NIVEIS_PADRAO)).toMatchObject({ numero: 2, nome: "Explorador" });
    expect(nivelDe(5000, NIVEIS_PADRAO)).toMatchObject({ numero: 5, nome: "Sábio", proximo: null, faltam: 0 });
  });
  it("pontos negativos ficam no primeiro nível", () => {
    expect(nivelDe(-20, NIVEIS_PADRAO).numero).toBe(1);
  });
});

describe("normalizarNiveis", () => {
  it("ordena, tira vazios e repetidos e começa em 0", () => {
    expect(
      normalizarNiveis([
        { nome: "B", min: 50 },
        { nome: "", min: 10 },
        { nome: "A", min: 5 },
        { nome: "C", min: 50 },
      ]),
    ).toEqual([
      { nome: "A", min: 0 },
      { nome: "B", min: 50 },
    ]);
  });
  it("sem níveis volta ao padrão", () => {
    expect(normalizarNiveis([])).toEqual(NIVEIS_PADRAO);
  });
});

describe("ranking", () => {
  it("empate divide a posição", () => {
    const r = ranking([
      { nome: "Bia", pontos: 30 },
      { nome: "Ana", pontos: 30 },
      { nome: "Caio", pontos: 50 },
      { nome: "Davi", pontos: 10 },
    ]);
    expect(r.map((x) => `${x.posicao} ${x.nome}`)).toEqual(["1 Caio", "2 Ana", "2 Bia", "4 Davi"]);
  });
});
