import { describe, expect, it } from "vitest";
import { anciaoDaSemana, proximasSemanas, sabadoDaSemana } from "../rodizio";

const rodizio = { inicio: "2027-01-02", anciaos: [{ nome: "Jurandir" }, { nome: "Henrique" }, { nome: "Denise" }] };

describe("rodízio do ancião da semana", () => {
  it("a semana começa no sábado", () => {
    expect(sabadoDaSemana("2027-01-02")).toBe("2027-01-02"); // sábado
    expect(sabadoDaSemana("2027-01-03")).toBe("2027-01-02"); // domingo
    expect(sabadoDaSemana("2027-01-06")).toBe("2027-01-02"); // quarta
    expect(sabadoDaSemana("2027-01-08")).toBe("2027-01-02"); // sexta
    expect(sabadoDaSemana("2027-01-09")).toBe("2027-01-09");
  });

  it("revezamento contínuo a partir do início", () => {
    expect(anciaoDaSemana(rodizio, "2027-01-03")?.nome).toBe("Jurandir");
    expect(anciaoDaSemana(rodizio, "2027-01-13")?.nome).toBe("Henrique");
    expect(anciaoDaSemana(rodizio, "2027-01-20")?.nome).toBe("Denise");
    expect(anciaoDaSemana(rodizio, "2027-01-23")?.nome).toBe("Jurandir");
    expect(anciaoDaSemana(rodizio, "2026-12-30")).toBeNull(); // antes do início
    expect(anciaoDaSemana(null, "2027-01-03")).toBeNull();
  });

  it("próximas semanas", () => {
    const s = proximasSemanas(rodizio, "2026-12-14", 4);
    expect(s.map((x) => `${x.sabado} ${x.anciao?.nome}`)).toEqual([
      "2027-01-02 Jurandir",
      "2027-01-09 Henrique",
      "2027-01-16 Denise",
      "2027-01-23 Jurandir",
    ]);
  });
});
