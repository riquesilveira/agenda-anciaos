"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import type { EtapaCulto } from "@/lib/culto";
import { salvarModeloCulto } from "../../acoes";

const PARTES = { escola: "Escola Sabatina", culto: "Culto" } as const;

/** Lista editável das etapas do culto: título, horário, de qual escala vêm as pessoas e a função. */
export function EditorCulto({
  inicial,
  padrao,
  departamentos,
}: {
  inicial: EtapaCulto[];
  /** Programa sugerido pelo 7Líder, para recomeçar. */
  padrao: EtapaCulto[];
  departamentos: { id: string; nome: string }[];
}) {
  const router = useRouter();
  const [etapas, setEtapas] = useState<EtapaCulto[]>(inicial);
  const [erro, setErro] = useState("");
  const [salvo, setSalvo] = useState(false);
  const [salvando, iniciar] = useTransition();

  const mudar = (id: string, parcial: Partial<EtapaCulto>) => {
    setSalvo(false);
    setEtapas((l) => l.map((e) => (e.id === id ? { ...e, ...parcial } : e)));
  };
  const mover = (id: string, passo: number) =>
    setEtapas((l) => {
      const i = l.findIndex((e) => e.id === id);
      const j = i + passo;
      if (j < 0 || j >= l.length) return l;
      const n = [...l];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const valorFonte = (e: EtapaCulto) =>
    e.fonte?.tipo === "pregacao" ? "pregacao" : e.fonte?.tipo === "departamento" ? e.fonte.departamento_id : "";

  return (
    <div className="space-y-5">
      {(["escola", "culto"] as const).map((parte) => (
        <section key={parte} className="space-y-2">
          <h2 className="text-sm font-semibold tracking-wide text-indigo-700 uppercase">{PARTES[parte]}</h2>
          {etapas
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
                    onClick={() => setEtapas((l) => l.filter((x) => x.id !== e.id))}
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
            onClick={() => setEtapas((l) => [...l, { id: `n${Date.now()}`, parte, titulo: "", horario: null, fonte: null }])}
            className="inline-flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline"
          >
            <Plus size={15} /> Etapa em {PARTES[parte]}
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
            if (!confirm("Voltar ao programa sugerido pelo 7Líder? Suas mudanças só valem depois de salvar.")) return;
            setSalvo(false);
            setEtapas(padrao);
          }}
        >
          Voltar ao padrão
        </button>
      </div>
    </div>
  );
}
