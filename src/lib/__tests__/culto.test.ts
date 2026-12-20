import { describe, expect, it } from "vitest";
import { cultosDoMes, modeloDoDia, modeloPadrao, montarPrograma, proximoCulto } from "../culto";

const deps = [
  { id: "mus", nome: "Música" },
  { id: "es", nome: "Escola Sabatina" },
  { id: "mc", nome: "Ministério da Criança" },
];

describe("programa do culto", () => {
  it("modelo padrão liga as etapas aos departamentos pelo nome", () => {
    const m = modeloPadrao(deps);
    expect(m[0]).toMatchObject({ titulo: "Louvor", horario: "08:50", fonte: { tipo: "departamento", departamento_id: "mus" } });
    expect(m.find((e) => e.titulo === "Pregação")?.fonte).toEqual({ tipo: "pregacao" });
    expect(m.find((e) => e.titulo === "Anúncios")?.fonte).toBeNull(); // sem Comunicação na lista
    expect(m.filter((e) => e.parte === "escola")).toHaveLength(6);
  });

  it("puxa as pessoas da escala do departamento, com filtro de função", () => {
    const m = montarPrograma(
      [
        { id: "1", parte: "escola", titulo: "Louvor", fonte: { tipo: "departamento", departamento_id: "mus" } },
        { id: "2", parte: "culto", titulo: "Mensagem musical", fonte: { tipo: "departamento", departamento_id: "mus", funcao: "mensagem" } },
        { id: "3", parte: "culto", titulo: "Pregação", fonte: { tipo: "pregacao" } },
        { id: "4", parte: "escola", titulo: "Lição", fonte: { tipo: "departamento", departamento_id: "es" } },
      ],
      {
        escalas: new Map([["mus", [{ nome: "Ana", funcao: "Teclado" }, { nome: "Bia", funcao: "Mensagem Musical" }]]]),
        nomeDepartamento: new Map([["mus", "Música"], ["es", "Escola Sabatina"]]),
        pregador: { nome: "Pr. João", tema: "Esperança" },
      },
    );
    expect(m[0].pessoas.map((p) => p.nome)).toEqual(["Ana", "Bia"]);
    expect(m[1].pessoas.map((p) => p.nome)).toEqual(["Bia"]);
    expect(m[2].pessoas).toEqual([{ nome: "Pr. João", funcao: "Esperança" }]);
    expect(m[3]).toMatchObject({ semNinguem: true, origem: "Escola Sabatina" });
  });

  it("próximo culto: quarta, sábado ou domingo", () => {
    expect(proximoCulto("2027-01-07")).toBe("2027-01-09"); // quinta -> sábado
    expect(proximoCulto("2027-01-09")).toBe("2027-01-09"); // sábado: hoje
    expect(proximoCulto("2027-01-11")).toBe("2027-01-13"); // segunda -> quarta
    expect(proximoCulto("2027-01-10")).toBe("2027-01-10"); // domingo: hoje
    expect(proximoCulto("2026-12-20")).toBe("2027-01-02"); // antes do início
  });

  it("dias de culto do mês e modelo de quarta/domingo", () => {
    expect(cultosDoMes("2027-01").slice(0, 4)).toEqual(["2027-01-02", "2027-01-03", "2027-01-06", "2027-01-09"]);
    const m = modeloDoDia([{ id: "x", nome: "Recepção" }, { id: "mus", nome: "Música" }]);
    expect(m.map((e) => e.titulo)).toEqual(["Louvor", "Recepção", "Pregação"]);
  });
});
