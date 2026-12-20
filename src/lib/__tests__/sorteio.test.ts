import { describe, expect, it } from "vitest";
import { datasDoMes, mesesSeguintes, podeNoDia, sortearEscala } from "../sorteio";

const sabados = ["2027-01-02", "2027-01-09", "2027-01-16", "2027-01-23", "2027-01-30"];

describe("escala automática", () => {
  it("datas do mês pelos dias da semana, a partir de hoje", () => {
    expect(datasDoMes("2027-01", [6], "2027-01-01")).toEqual(sabados);
    expect(datasDoMes("2027-01", [6], "2027-01-10")).toEqual(sabados.slice(2));
    expect(datasDoMes("2027-01", [0, 3], "2027-01-25")).toEqual(["2027-01-27", "2027-01-31"]);
  });

  it("equilibra: todos com quantidades parecidas, sem repetir no dia", () => {
    const plano = sortearEscala({ datas: sabados, membros: ["a", "b", "c", "d"], porDia: 2 });
    const vezes = new Map<string, number>();
    for (const lista of plano.values()) {
      expect(new Set(lista).size).toBe(lista.length);
      expect(lista).toHaveLength(2);
      for (const m of lista) vezes.set(m, (vezes.get(m) ?? 0) + 1);
    }
    const contagens = [...vezes.values()];
    expect(Math.max(...contagens) - Math.min(...contagens)).toBeLessThanOrEqual(1);
  });

  it("evita a mesma pessoa em dias seguidos quando dá", () => {
    const plano = sortearEscala({ datas: sabados, membros: ["a", "b", "c", "d"], porDia: 2 });
    const dias = sabados.map((d) => plano.get(d)!);
    for (let i = 1; i < dias.length; i++) expect(dias[i].some((m) => dias[i - 1].includes(m))).toBe(false);
  });

  it("mantém quem já está escalado e só completa o que falta", () => {
    const plano = sortearEscala({
      datas: sabados.slice(0, 2),
      membros: ["a", "b", "c"],
      porDia: 2,
      jaEscalados: new Map([["2027-01-02", ["a", "b"]], ["2027-01-09", ["c"]]]),
    });
    expect(plano.has("2027-01-02")).toBe(false); // já completo
    expect(plano.get("2027-01-09")).toHaveLength(1);
    expect(plano.get("2027-01-09")).not.toContain("c");
  });

  it("equipe menor que o pedido: escala quem tem", () => {
    const plano = sortearEscala({ datas: ["2027-01-02"], membros: ["a"], porDia: 3 });
    expect(plano.get("2027-01-02")).toEqual(["a"]);
  });

  it("quantidade diferente por dia da semana", () => {
    const datas = ["2027-01-02", "2027-01-03", "2027-01-06"]; // sáb, dom, qua
    const porDow: Record<number, number> = { 6: 6, 0: 3, 3: 2 };
    const membros = Array.from({ length: 10 }, (_, i) => `m${i}`);
    const plano = sortearEscala({ datas, membros, porDia: (d) => porDow[new Date(`${d}T12:00:00Z`).getUTCDay()] });
    expect(plano.get("2027-01-02")).toHaveLength(6);
    expect(plano.get("2027-01-03")).toHaveLength(3);
    expect(plano.get("2027-01-06")).toHaveLength(2);
  });
});

describe("mesesSeguintes", () => {
  it("vira o ano", () => {
    expect(mesesSeguintes("2027-11", 3)).toEqual(["2027-11", "2027-12", "2028-01"]);
    expect(mesesSeguintes("2027-01", 1)).toEqual(["2027-01"]);
  });
});

describe("dias disponíveis", () => {
  it("só sorteia a pessoa nos dias em que ela pode", () => {
    const dias = { a: [6], b: null, c: [0] } as Record<string, number[] | null>;
    const plano = sortearEscala({
      datas: ["2027-01-02", "2027-01-03"], // sábado, domingo
      membros: ["a", "b", "c"],
      porDia: 3,
      disponivel: (m, d) => podeNoDia(dias[m], d),
    });
    expect([...(plano.get("2027-01-02") ?? [])].sort()).toEqual(["a", "b"]);
    expect([...(plano.get("2027-01-03") ?? [])].sort()).toEqual(["b", "c"]);
  });
  it("sem dias marcados pode em qualquer dia", () => {
    expect(podeNoDia(null, "2027-01-06")).toBe(true);
    expect(podeNoDia([], "2027-01-06")).toBe(true);
    expect(podeNoDia([6], "2027-01-06")).toBe(false);
  });
});
