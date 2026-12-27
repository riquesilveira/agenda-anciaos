"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ClipboardPaste, Plus, X } from "lucide-react";
import { DIAS_PROGRAMA, diaDaEtapa, lerProgramaColado, type DiaPrograma, type EtapaCulto } from "@/lib/culto";
import { salvarModeloCulto } from "../../acoes";

const PARTES = { escola: "Escola Sabatina", culto: "Culto" } as const;

/**
 * Programa da igreja para sábado, quarta e domingo (uma aba por dia): horário,
 * nome, ordem e de qual escala vêm as pessoas. "Colar programa" monta as
 * etapas do dia a partir de linhas como "08:50 Boas vindas".
 */
export function EditorCulto({
  inicial,
  padraoSabado,
  diaInicial,
  departamentos,
}: {
  inicial: EtapaCulto[];
  /** Programa sugerido pelo 7Líder para o sábado, para recomeçar. */
  padraoSabado: EtapaCulto[];
  diaInicial: DiaPrograma;
  departamentos: { id: string; nome: string }[];
}) {
  const router = useRouter();
  const [etapas, setEtapas] = useState<EtapaCulto[]>(inicial.map((e) => ({ ...e, dia: diaDaEtapa(e) })));
  const [dia, setDia] = useState<DiaPrograma>(diaInicial);
  const [colando, setColando] = useState(false);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [salvo, setSalvo] = useState(false);
  const [salvando, iniciar] = useTransition();

  const doDia = etapas.filter((e) => diaDaEtapa(e) === dia);
  const partes = dia === "sabado" ? (["escola", "culto"] as const) : (["culto"] as const);
  const nomeDia = DIAS_PROGRAMA.find((d) => d.dia === dia)!.nome;

  const alterar = (f: (l: EtapaCulto[]) => EtapaCulto[]) => {
    setSalvo(false);
    setEtapas(f);
  };
  const mudar = (id: string, parcial: Partial<EtapaCulto>) =>
    alterar((l) => l.map((e) => (e.id === id ? { ...e, ...parcial } : e)));
  const trocarDoDia = (novas: EtapaCulto[]) => alterar((l) => [...l.filter((e) => diaDaEtapa(e) !== dia), ...novas]);
  const mover = (id: string, passo: number) =>
    alterar((l) => {
      const e = l.find((x) => x.id === id)!;
      const irmas = l.filter((x) => diaDaEtapa(x) === diaDaEtapa(e) && x.parte === e.parte);
      const j = irmas.indexOf(e) + passo;
      if (j < 0 || j >= irmas.length) return l;
      const a = l.indexOf(e);
      const b = l.indexOf(irmas[j]);
      const n = [...l];
      [n[a], n[b]] = [n[b], n[a]];
      return n;
    });
  const valorFonte = (e: EtapaCulto) =>
    e.fonte?.tipo === "pregacao" ? "pregacao" : e.fonte?.tipo === "departamento" ? e.fonte.departamento_id : "";

  return (
    <div className="space-y-5">
      <div className="flex gap-1.5" role="tablist" aria-label="Dia do culto">
        {DIAS_PROGRAMA.map((d) => (
          <button
            key={d.dia}
            type="button"
            role="tab"
            aria-selected={dia === d.dia}
            onClick={() => {
              setDia(d.dia);
              setColando(false);
            }}
            className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition ${
              dia === d.dia
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300"
            }`}
          >
            {d.nome}
            <span className={`ml-1 text-xs ${dia === d.dia ? "text-indigo-100" : "text-slate-400"}`}>
              ({etapas.filter((e) => diaDaEtapa(e) === d.dia).length})
            </span>
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
        <button
          type="button"
          onClick={() => setColando((v) => !v)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-700 hover:underline"
        >
          <ClipboardPaste size={15} /> Colar programa de {nomeDia.toLowerCase()}
        </button>
        {colando && (
          <div className="mt-2 space-y-2">
            <p className="text-xs text-slate-500">
              Uma etapa por linha, com o horário na frente (ex: <i>08:50 Boas vindas e oração</i>).
              {dia === "sabado" && " Uma linha só com “Culto” separa a Escola Sabatina do Culto."} As etapas de{" "}
              {nomeDia.toLowerCase()} serão trocadas por estas.
            </p>
            <textarea
              className="campo min-h-40 font-mono text-sm"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={
                dia === "sabado"
                  ? "08:50 Boas vindas e oração inicial\n08:51 Louvor 1\n…\nCulto\n10:25 Anúncios"
                  : "19:00 Boas vindas e oração\n19:01 Louvor 1\n…"
              }
            />
            <button
              type="button"
              className="botao"
              onClick={() => {
                const novas = lerProgramaColado(texto, dia, departamentos);
                if (!novas.length) return setErro("Nenhuma linha com horário foi encontrada.");
                setErro("");
                trocarDoDia(novas.map((e) => ({ ...e, id: `${e.id}-${Date.now().toString(36)}` })));
                setColando(false);
                setTexto("");
              }}
            >
              Montar etapas
            </button>
          </div>
        )}
      </div>

      {dia !== "sabado" && !doDia.length && (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
          Sem programa salvo para {nomeDia.toLowerCase()}: a aba Culto mostra as escalas do dia e a pregação. Cole o programa ou
          acrescente etapas.
        </p>
      )}

      {partes.map((parte) => (
        <section key={parte} className="space-y-2">
          {dia === "sabado" && <h2 className="text-sm font-semibold tracking-wide text-indigo-700 uppercase">{PARTES[parte]}</h2>}
          {doDia
            .filter((e) => e.parte === parte)
            .map((e) => (
              <div key={e.id} className="space-y-2 rounded-xl bg-white p-3 ring-1 ring-slate-200">
                <div className="flex items-center gap-1.5">
                  <input
                    type="time"
                    className="campo w-28 shrink-0"
                    value={e.horario ?? ""}
                    onChange={(ev) => mudar(e.id, { horario: ev.target.value || null })}
                    aria-label="Horário"
                  />
                  <input
                    className="campo min-w-0 flex-1"
                    value={e.titulo}
                    onChange={(ev) => mudar(e.id, { titulo: ev.target.value })}
                    placeholder="Etapa"
                    aria-label="Etapa"
                  />
                  <button
                    type="button"
                    onClick={() => mover(e.id, -1)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100"
                    aria-label="Subir"
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => mover(e.id, 1)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100"
                    aria-label="Descer"
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => alterar((l) => l.filter((x) => x.id !== e.id))}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    aria-label="Tirar etapa"
                  >
                    <X size={15} />
                  </button>
                </div>
                <div className="flex gap-1.5">
                  <select
                    className="campo min-w-0 flex-1 text-sm"
                    value={valorFonte(e)}
                    aria-label="Quem participa vem da escala de"
                    onChange={(ev) => {
                      const v = ev.target.value;
                      mudar(e.id, {
                        fonte:
                          v === "pregacao"
                            ? { tipo: "pregacao" }
                            : v
                              ? { tipo: "departamento", departamento_id: v, funcao: null }
                              : null,
                      });
                    }}
                  >
                    <option value="">Sem escala ligada</option>
                    <option value="pregacao">Escala de pregação</option>
                    {departamentos.map((d) => (
                      <option key={d.id} value={d.id}>
                        Escala: {d.nome}
                      </option>
                    ))}
                  </select>
                  {e.fonte?.tipo === "departamento" && (
                    <input
                      className="campo w-36 shrink-0 text-sm"
                      placeholder="Função (opcional)"
                      value={e.fonte.funcao ?? ""}
                      aria-label="Função"
                      onChange={(ev) =>
                        mudar(e.id, {
                          fonte: {
                            tipo: "departamento",
                            departamento_id: (e.fonte as { departamento_id: string }).departamento_id,
                            funcao: ev.target.value || null,
                          },
                        })
                      }
                    />
                  )}
                </div>
              </div>
            ))}
          <button
            type="button"
            onClick={() =>
              alterar((l) => [...l, { id: `n${Date.now().toString(36)}`, dia, parte, titulo: "", horario: null, fonte: null }])
            }
            className="inline-flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline"
          >
            <Plus size={15} /> Etapa {dia === "sabado" ? `em ${PARTES[parte]}` : `na ${nomeDia.toLowerCase()}`}
          </button>
        </section>
      ))}

      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="botao"
          disabled={salvando}
          onClick={() =>
            iniciar(async () => {
              setErro("");
              const r = await salvarModeloCulto(etapas);
              if (r.erro) return setErro(r.erro);
              setSalvo(true);
              router.refresh();
            })
          }
        >
          {salvando ? "Salvando…" : "Salvar programa"}
        </button>
        {salvo && <span className="text-sm text-emerald-700">Salvo!</span>}
        <button
          type="button"
          className="ml-auto text-sm text-slate-500 hover:text-slate-800 hover:underline"
          onClick={() => {
            const msg =
              dia === "sabado"
                ? "Voltar o sábado ao programa sugerido pelo 7Líder? Só vale depois de salvar."
                : `Apagar o programa de ${nomeDia.toLowerCase()}? A aba Culto volta a mostrar só as escalas do dia. Só vale depois de salvar.`;
            if (!confirm(msg)) return;
            trocarDoDia(dia === "sabado" ? padraoSabado.map((e) => ({ ...e, dia: "sabado" })) : []);
          }}
        >
          {dia === "sabado" ? "Voltar ao padrão" : "Limpar este dia"}
        </button>
      </div>
    </div>
  );
}
