import { describe, expect, it } from "vitest";
import { cultosDoMes, etapasDoDia, horarioDoCulto, lerProgramaColado, modeloDoDia, modeloPadrao, montarPrograma, proximoCulto } from "../culto";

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
    expect(m[0].pessoas.map((p) => p.nome)).toEqual(["Ana"]); // quem canta a mensagem musical não entra no louvor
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

describe("lerProgramaColado", () => {
  const deps = [
    { id: "mus", nome: "Música" },
    { id: "es", nome: "Escola Sabatina" },
    { id: "com", nome: "Comunicação" },
    { id: "cri", nome: "Ministério da Criança" },
    { id: "mor", nome: "Mordomia" },
    { id: "sau", nome: "Ministério da Saúde" },
  ];
  it("sábado: troca de parte, horário, nome em frase e escala sugerida", () => {
    const texto = `HORÁRIO ESCOLA SABATINA
08:50 BOAS VINDAS E ORAÇÃO INICIAL
08:51 LOUVOR 1
10:20 ORAÇÃO FINAL - ES
HORÁRIO CULTO
10:25 ANÚNCIOS
10:30 MOMENTO INFANTIL
10:37 PROVAI E VEDE
10:55 SERMÃO
10:47 ORAÇÃO DE JOELHOS`;
    const e = lerProgramaColado(texto, "sabado", deps);
    expect(e.map((x) => [x.parte, x.horario, x.titulo])).toEqual([
      ["escola", "08:50", "Boas vindas e oração inicial"],
      ["escola", "08:51", "Louvor 1"],
      ["escola", "10:20", "Oração final - ES"],
      ["culto", "10:25", "Anúncios"],
      ["culto", "10:30", "Momento infantil"],
      ["culto", "10:37", "Provai e vede"],
      ["culto", "10:55", "Sermão"],
      ["culto", "10:47", "Oração de joelhos"],
    ]);
    expect(e.map((x) => (x.fonte?.tipo === "departamento" ? x.fonte.departamento_id : (x.fonte?.tipo ?? null)))).toEqual([
      "es", "mus", "es", "com", "cri", "mor", "pregacao", null,
    ]);
    expect(e.every((x) => x.dia === "sabado")).toBe(true);
  });
  it("domingo: tudo no culto; ignora linhas sem horário", () => {
    const e = lerProgramaColado("DOMINGO\n19:00 Boas vindas e oração\n19:11 Minutos de saúde\n19h20 Sermão", "domingo", deps);
    expect(e.map((x) => [x.parte, x.horario, x.titulo])).toEqual([
      ["culto", "19:00", "Boas vindas e oração"],
      ["culto", "19:11", "Minutos de saúde"],
      ["culto", "19:20", "Sermão"],
    ]);
    expect(e[1].fonte).toEqual({ tipo: "departamento", departamento_id: "sau" });
  });
});

describe("etapasDoDia", () => {
  it("sem dia é sábado", () => {
    const itens = [{ id: "a" }, { id: "b", dia: "quarta" as const }];
    expect(etapasDoDia(itens, "sabado").map((x) => x.id)).toEqual(["a"]);
    expect(etapasDoDia(itens, "quarta").map((x) => x.id)).toEqual(["b"]);
  });
});

describe("horarioDoCulto", () => {
  it("quarta 20h, domingo 19h, sábado pelo programa", () => {
    expect(horarioDoCulto("2027-01-06")).toBe("20:00");
    expect(horarioDoCulto("2027-01-03")).toBe("19:00");
    expect(horarioDoCulto("2027-01-02")).toBeNull();
    expect(horarioDoCulto("2027-01-05")).toBeNull();
  });
  it("modeloDoDia põe o início na primeira etapa", () => {
    expect(modeloDoDia([{ id: "mus", nome: "Música" }], "19:00")[0].horario).toBe("19:00");
    expect(modeloDoDia([], "20:00")[0]).toMatchObject({ titulo: "Pregação", horario: "20:00" });
  });
});

describe("Equipe de Louvor x Mensagem musical", () => {
  it("separa quem canta a mensagem musical do louvor", () => {
    const fonte = { tipo: "departamento" as const, departamento_id: "mus" };
    const etapas = [
      { id: "a", parte: "culto" as const, titulo: "Louvor 1", fonte },
      { id: "b", parte: "culto" as const, titulo: "Mensagem musical", fonte },
    ];
    const r = montarPrograma(etapas, {
      escalas: new Map([["mus", [{ nome: "Ana", funcao: null }, { nome: "Bia", funcao: "Mensagem musical" }]]]),
      nomeDepartamento: new Map([["mus", "Música"]]),
    });
    expect(r[0].pessoas.map((p) => p.nome)).toEqual(["Ana"]);
    expect(r[1].pessoas.map((p) => p.nome)).toEqual(["Bia"]);
  });
});
