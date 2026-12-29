import { describe, expect, it } from "vitest";
import {
  dataComemorativa,
  aplicarModelo,
  fotosDosMembros,
  lembreteAssociado,
  MODELO_SUGERIDO,
  lembretesDeVespera,
  mensagemAvisoEscala,
  mensagemLinkLembretes,
  quandoE,
  responsaveisDoDepartamento,
  textoEscalaWhatsapp, avisoDoDia, avisoEscalado, contasDosAssociados, marcaODiaNaEscala } from "../escalas";

it("quandoE", () => {
  expect(quandoE("2026-12-05", "2026-12-05")).toBe("hoje");
  expect(quandoE("2026-12-06", "2026-12-05")).toBe("amanhã");
  expect(quandoE("2026-12-12", "2026-12-05")).toBe("sábado, 12 de dezembro");
});

it("mensagem de aviso no dia", () => {
  expect(
    mensagemAvisoEscala({
      nome: "Pedro",
      funcao: "Teclado",
      dia: { data: "2026-12-05", horario: "09:00", titulo: "Culto Divino" },
      departamento: "Música",
      hoje: "2026-12-05",
    }),
  ).toBe("Olá, Pedro! Passando para lembrar que hoje é o seu dia na escala de Música (Teclado): Culto Divino, às 9h. Conto com você!");
});

it("mensagem com data e sem função/título", () => {
  expect(
    mensagemAvisoEscala({
      nome: "Lucas",
      funcao: null,
      dia: { data: "2026-12-12", horario: null, titulo: null },
      departamento: "Diaconato",
      hoje: "2026-12-05",
    }),
  ).toBe("Olá, Lucas! Passando para lembrar que sábado, 12 de dezembro é o seu dia na escala de Diaconato. Conto com você!");
});

it("texto da escala para o WhatsApp", () => {
  const t = textoEscalaWhatsapp({
    titulo: "Escala de Música",
    emoji: "🎵",
    marcador: "👤",
    mes: "Dezembro de 2026",
    igreja: "IASD Aeroporto",
    linhas: [
      { data: "2026-12-05", titulo: "Culto Divino · 9h", nomes: ["Pedro (Teclado)", "Ana"] },
      { data: "2026-12-09", titulo: "", nomes: [] },
    ],
  });
  expect(t).toBe(
    [
      "🎵 *ESCALA DE MÚSICA*",
      "_Dezembro de 2026 · IASD Aeroporto_",
      "",
      "🗓️ *Sáb, 05/12* · Culto Divino · 9h",
      "👤 Pedro (Teclado)",
      "👤 Ana",
      "",
      "🗓️ *Qua, 09/12*",
      "_a definir_",
      "",
      "Qualquer imprevisto, me avise com antecedência. 🙏",
    ].join("\n"),
  );
});


it("lembretes de véspera: líderes recebem; sem líder, o ancião", () => {
  const r = lembretesDeVespera(
    [
      { departamento: { id: "mus", nome: "Música", anciao_id: "h" }, lideres: ["ana"], pessoas: ["Roberto", "Pedro"] },
      { departamento: { id: "son", nome: "Sonoplastia", anciao_id: "h" }, lideres: [], pessoas: ["Lucas"] },
      { departamento: { id: "dia", nome: "Diaconato", anciao_id: "j" }, lideres: ["ana"], pessoas: [] },
    ],
    "2026-12-05",
  );
  expect(r.get("ana")).toEqual({
    titulo: "Escala de amanhã: 2 pessoas para avisar",
    corpo: "Música: Roberto, Pedro",
    url: "/escalas/d/mus?mes=2026-12&dia=2026-12-05",
    tag: "vespera-2026-12-05",
  });
  expect(r.get("h")?.titulo).toBe("Escala de amanhã: 1 pessoa para avisar");
  expect(r.has("j")).toBe(false);
});

it("lembrete automático do associado", () => {
  expect(
    lembreteAssociado({
      nome: "Pedro",
      dia: { data: "2026-12-06", horario: "09:00", titulo: "Culto Divino" },
      departamento: "Música",
      token: "abc",
      hoje: "2026-12-05",
    }),
  ).toEqual({
    titulo: "Escala de Música: amanhã",
    corpo: "Olá, Pedro! Amanhã é o seu dia: Culto Divino, às 9h. Toque para confirmar.",
    url: "/m/abc",
    tag: "escala-abc-2026-12-06",
  });
});

it("link de lembretes e responsáveis", () => {
  expect(mensagemLinkLembretes("Lucas", "Diaconato", "https://x/m/t")).toContain("https://x/m/t");
  expect(responsaveisDoDepartamento([], "h")).toEqual(["h"]);
  expect(responsaveisDoDepartamento(["a"], "h")).toEqual(["a"]);
  expect(responsaveisDoDepartamento([], null)).toEqual([]);
});

it("mensagem padrão do líder", () => {
  const base = { nome: "Pedro", funcao: null, departamento: "Música", hoje: "2026-12-05" };
  expect(aplicarModelo(MODELO_SUGERIDO, { ...base, dia: { data: "2026-12-06", horario: "09:00", titulo: null } })).toBe(
    "Olá, Pedro! Passando para lembrar que amanhã é o seu dia na escala de Música, às 9h. Conto com você! 🙏",
  );
  // sem horário: some o "às"
  expect(aplicarModelo(MODELO_SUGERIDO, { ...base, dia: { data: "2026-12-12", horario: null, titulo: null } })).toBe(
    "Olá, Pedro! Passando para lembrar que sábado, 12 de dezembro é o seu dia na escala de Música. Conto com você! 🙏",
  );
  expect(aplicarModelo("Oi {NOME} ({funcao}) {xyz}", { ...base, dia: { data: "2026-12-05", horario: null, titulo: null } })).toBe("Oi Pedro {xyz}");
  expect(
    mensagemAvisoEscala({ ...base, dia: { data: "2026-12-05", horario: null, titulo: "Culto" }, modelo: "{nome}: {programacao} {quando}!" }),
  ).toBe("Pedro: Culto hoje!");
});

it("foto do associado vem da conta da pessoa", () => {
  const perfis = [
    { nome: "Henrique Silva", whatsapp: "(43) 99999-0000", foto_url: "h.jpg" },
    { nome: "Dono do Número", whatsapp: "43 99999-1111", foto_url: "dono.jpg" },
    { nome: "Ana", whatsapp: null, foto_url: "a.jpg" },
    { nome: "Ana", whatsapp: null, foto_url: "a2.jpg" },
    { nome: "José", whatsapp: null, foto_url: "j.jpg" },
    { nome: "Sem Foto", whatsapp: "43 98888-0000", foto_url: null },
    { nome: "RAUL YAN SOUZA", whatsapp: null, foto_url: "r.jpg" },
    { nome: "Ana Lima", whatsapp: null, foto_url: "al.jpg" },
  ];
  const fotos = fotosDosMembros(
    [
      { id: "1", nome: "Henrique", whatsapp: "43999990000" }, // pelo WhatsApp
      { id: "2", nome: "Ana", whatsapp: null }, // nome repetido: não arrisca
      { id: "3", nome: "jose", whatsapp: null }, // nome sem acento/maiúscula
      { id: "4", nome: "Sem Foto", whatsapp: "43988880000" },
      { id: "5", nome: "Raul", whatsapp: null }, // só o primeiro nome, uma conta com ele
      { id: "6", nome: "Carol", whatsapp: "43 99999-1111" }, // mesmo número em duas pessoas:
      { id: "7", nome: "Bia", whatsapp: "43999991111" }, //   não pega a foto do dono do número
    ],
    perfis,
  );
  expect(Object.fromEntries(fotos)).toEqual({ "1": "h.jpg", "3": "j.jpg", "5": "r.jpg" });
});

describe("contasDosAssociados", () => {
  it("liga o associado à conta com o mesmo WhatsApp na mesma igreja", () => {
    const mapa = contasDosAssociados(
      [
        { id: "a1", whatsapp: "(43) 99999-0001", igreja_id: "i1" },
        { id: "a2", whatsapp: "43 99999-0002", igreja_id: "i1" },
        { id: "a3", whatsapp: null, igreja_id: "i1" },
      ],
      [
        { id: "p1", whatsapp: "+55 43 99999-0001", igreja_id: "i1" },
        { id: "p2", whatsapp: "43999990002", igreja_id: "i2" }, // outra igreja
      ],
    );
    expect(mapa.get("a1")).toEqual(["p1"]);
    expect(mapa.has("a2")).toBe(false);
    expect(mapa.has("a3")).toBe(false);
  });
});

describe("avisoEscalado", () => {
  it("diz o ministério, o dia e a função, e leva para a escala do mês", () => {
    const n = avisoEscalado({
      dia: { data: "2026-12-05", horario: "09:00:00", titulo: "Culto" },
      departamento: { id: "d1", nome: "Música" },
      funcao: "Teclado",
      hoje: "2026-12-01",
    });
    expect(n.titulo).toBe("Você está na escala de Música");
    expect(n.corpo).toContain("Teclado");
    expect(n.url).toBe("/escalas/d/d1?mes=2026-12");
  });
});

describe("avisoDoDia", () => {
  it("diz que é hoje, com horário e função", () => {
    const n = avisoDoDia({
      dia: { data: "2027-01-06", horario: "19:30:00", titulo: "Culto de oração" },
      departamento: { id: "d1", nome: "Música" },
      funcao: "Violão",
    });
    expect(n.titulo).toBe("Hoje você está na escala de Música");
    expect(n.corpo).toBe("Culto de oração · às 19h30 · Violão. Bom trabalho!");
  });
});

describe("marcaODiaNaEscala", () => {
  it("mostra dias especiais e esconde reuniões de líderes da Associação", () => {
    const a = (titulo: string) => marcaODiaNaEscala({ origem: "associacao", titulo });
    expect(a("Dia Mundial do Jovem Adventista")).toBe(true);
    expect(a("Dia do Desbravador")).toBe(true);
    expect(a("Missão Calebe")).toBe(true);
    expect(a("Encontro de Líderes MM (Distritais e Coordenadoras)")).toBe(false);
    expect(a("Concílio MJA e Comunicação")).toBe(false);
    expect(a("Treinamento Integrado - Londrina")).toBe(false);
    expect(a("PGP - Pastores e Mentores")).toBe(false);
    expect(marcaODiaNaEscala({ origem: "local", titulo: "Encontro de casais" })).toBe(true);
  });
});

describe("dataComemorativa", () => {
  const a = (titulo: string, fonte: string | null = "ANP") => dataComemorativa({ origem: "associacao", titulo, fonte });
  it("mantém datas e semanas comemorativas", () => {
    for (const t of ["Dia das Mães", "Dia Mundial do Jovem Adventista", "Semana Santa", "10 Dias de Clamor", "Missão Calebe", "Campori ANP", "Domingo de Páscoa", "13º Sábado - Tudo Começa em Casa"])
      expect(a(t), t).toBe(true);
    expect(a("Tiradentes", "Nacional")).toBe(true);
  });
  it("tira encontros, treinamentos e o resto do calendário", () => {
    for (const t of ["Encontro de Líderes MC", "Treinamento Integrado - Londrina", "PAMP", "Curso de Noivos - MGÁ", "Concílio Pastoral", "Formatura Maringá - Novo Tempo"])
      expect(a(t), t).toBe(false);
    expect(a("Aniversário Maringá", "Nacional")).toBe(false);
  });
  it("programação da própria igreja aparece sempre", () => {
    expect(dataComemorativa({ origem: "local", titulo: "Quarta de poder" })).toBe(true);
  });
});
