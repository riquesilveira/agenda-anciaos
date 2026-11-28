import { expect, it } from "vitest";
import { mensagemSemanaAnciao } from "../semana";

it("mensagem de feliz semana para o ancião", () => {
  const m = mensagemSemanaAnciao({
    nome: "Henrique Silva",
    inicio: "2026-11-29",
    pregacoes: [
      { data: "2026-11-29", pregador: "Pr. João" },
      { data: "2026-12-02", pregador: null },
      { data: "2026-12-05", pregador: "Ana" },
    ],
    programacoes: [
      { data: "2026-11-30", titulo: "Ensaio", hora: "20:00" },
      { data: "2026-12-01", titulo: "PG", hora: null },
      { data: "2026-12-03", titulo: "Reunião", hora: "19:30" },
      { data: "2026-12-04", titulo: "Vigília", hora: "22:00" },
    ],
  });
  expect(m.titulo).toBe("Feliz semana, Henrique! 🙏");
  expect(m.corpo).toBe(
    "Sua semana começa amanhã.\n" +
      "Pregadores: Dom 29 · Pr. João; Qua 2 · a definir; Sáb 5 · Ana.\n" +
      "Programações: Seg 30 20h Ensaio; Ter 1 PG; Qui 3 19h30 Reunião e mais 1.",
  );
  expect(m.url).toBe("/semana?inicio=2026-11-29");
});
