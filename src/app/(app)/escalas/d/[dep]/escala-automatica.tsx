"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Shuffle, X } from "lucide-react";
import { MESES_AUTOMATICA, datasDoMes, mesesSeguintes, podeNoDia, sortearEscala } from "@/lib/sorteio";
import { maiuscula, nomeDoMes } from "@/lib/datas";
import type { EscalaDia, MembroDepartamento } from "@/lib/tipos";
import { salvarEscalaSorteada } from "../../../acoes";

const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DIA_LONGO = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const rotulo = (data: string) => {
  const dow = new Date(`${data}T12:00:00Z`).getUTCDay();
  return `${SEMANA[dow]} ${Number(data.slice(8))}/${data.slice(5, 7)}`;
};

/**
 * "Escala automática": o líder escolhe os dias da semana e quantas pessoas por
 * dia; o sistema sorteia a equipe de forma equilibrada (sortearEscala), mostra a
 * prévia e só grava quando o líder confirma. Completa o que falta: quem já está
 * escalado continua.
 */
export function EscalaAutomatica({
  departamentoId,
  mes,
  hoje,
  membros,
  dias,
}: {
  departamentoId: string;
  mes: string;
  hoje: string;
  membros: MembroDepartamento[];
  dias: EscalaDia[];
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  // Dias da semana escolhidos e quantas pessoas em cada (ex: sáb 6, dom 3, qua 2).
  const [porDiaSemana, setPorDiaSemana] = useState<Record<number, number>>({ 6: 2 });
  const diasSemana = Object.keys(porDiaSemana).map(Number);
  const chave = `7lider-escala-auto-${departamentoId}`;
  // Lembra a última configuração deste ministério neste aparelho.
  useEffect(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem(chave) ?? "null");
      if (salvo && typeof salvo === "object") setPorDiaSemana(salvo);
    } catch {}
  }, [chave]);
  useEffect(() => {
    try {
      localStorage.setItem(chave, JSON.stringify(porDiaSemana));
    } catch {}
  }, [chave, porDiaSemana]);
  const [quantosMeses, setQuantosMeses] = useState(1);
  const meses = mesesSeguintes(mes, quantosMeses);
  const [plano, setPlano] = useState<Map<string, string[]> | null>(null);
  const [erro, setErro] = useState("");
  const [salvando, iniciar] = useTransition();

  const nomeDe = useMemo(() => new Map(membros.map((m) => [m.id, m.nome])), [membros]);
  const dispPorId = useMemo(() => new Map(membros.map((m) => [m.id, m.dias_disponiveis])), [membros]);
  const jaEscalados = useMemo(() => {
    const mapa = new Map<string, string[]>();
    for (const d of dias) mapa.set(d.data, [...(mapa.get(d.data) ?? []), ...(d.pessoas ?? []).map((p) => p.membro_id)]);
    return mapa;
  }, [dias]);
  const datas = meses.flatMap((m) => datasDoMes(m, diasSemana, m === hoje.slice(0, 7) ? hoje : `${m}-01`));

  const sortear = () => {
    setErro("");
    setPlano(
      sortearEscala({
        datas,
        membros: membros.map((m) => m.id),
        porDia: (d) => porDiaSemana[new Date(`${d}T12:00:00Z`).getUTCDay()] ?? 1,
        jaEscalados,
        disponivel: (id, data) => podeNoDia(dispPorId.get(id), data),
      }),
    );
  };
  const fechar = () => {
    setAberto(false);
    setPlano(null);
    setErro("");
  };

  if (!aberto)
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-sm font-medium text-indigo-800 hover:bg-indigo-100"
      >
        <Shuffle size={15} /> Escala automática
      </button>
    );

  const total = plano ? [...plano.values()].reduce((n, l) => n + l.length, 0) : 0;

  return (
    <section className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-semibold text-slate-900">
            <Shuffle size={17} className="text-indigo-700" /> Escala automática
          </h3>
          <p className="text-xs text-slate-500">
            Sorteia a equipe de forma equilibrada, só nos dias em que cada um pode, e sem repetir a pessoa em dias seguidos. Só completa o que falta.
          </p>
        </div>
        <button type="button" onClick={fechar} className="rounded p-1 text-slate-400 hover:bg-white" aria-label="Fechar">
          <X size={18} />
        </button>
      </div>

      <div>
        <label className="rotulo" htmlFor="quantos-meses">
          Quantos meses
        </label>
        <select
          id="quantos-meses"
          className="campo"
          value={quantosMeses}
          onChange={(e) => {
            setPlano(null);
            setQuantosMeses(Number(e.target.value));
          }}
        >
          {Array.from({ length: MESES_AUTOMATICA }, (_, i) => i + 1).map((n) => {
            const nome = (m: string) => maiuscula(nomeDoMes(m).split(" de ")[0]);
            const ate = mesesSeguintes(mes, n).at(-1)!;
            return (
              <option key={n} value={n}>
                {n === 1 ? `1 mês (${nome(mes)})` : `${n} meses (${nome(mes)} a ${nome(ate)})`}
              </option>
            );
          })}
        </select>
      </div>

      <div>
        <span className="rotulo">Em quais dias</span>
        <div className="flex flex-wrap gap-1.5">
          {SEMANA.map((s, i) => {
            const on = diasSemana.includes(i);
            return (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                title={DIA_LONGO[i]}
                onClick={() => {
                  setPlano(null);
                  setPorDiaSemana((atual) => {
                    const novo = { ...atual };
                    if (on) delete novo[i];
                    else novo[i] = 2;
                    return novo;
                  });
                }}
                className={`rounded-full px-3 py-1.5 text-sm font-medium ring-1 ${
                  on ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-600 ring-slate-200"
                }`}
              >
                {s}
              </button>
            );
          })}
        </div>
      </div>

      {diasSemana.length > 0 && (
        <div>
          <span className="rotulo">Pessoas por dia</span>
          <div className="space-y-1.5">
            {[6, 0, 1, 2, 3, 4, 5]
              .filter((d) => diasSemana.includes(d))
              .map((d) => (
                <label
                  key={d}
                  className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-1.5 ring-1 ring-slate-200"
                >
                  <span className="text-sm font-medium text-slate-700 capitalize">{DIA_LONGO[d]}</span>
                  <select
                    className="campo w-20 py-1"
                    aria-label={`Pessoas no ${DIA_LONGO[d]}`}
                    value={porDiaSemana[d]}
                    onChange={(e) => {
                      setPlano(null);
                      setPorDiaSemana((atual) => ({ ...atual, [d]: Number(e.target.value) }));
                    }}
                  >
                    {Array.from({ length: 12 }, (_, n) => n + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
          </div>
        </div>
      )}

      {!plano && (
        <button type="button" className="botao w-full" disabled={!datas.length || !membros.length} onClick={sortear}>
          <Shuffle size={16} /> Sortear {datas.length ? `${datas.length} ${datas.length === 1 ? "dia" : "dias"}` : ""}
        </button>
      )}
      {!datas.length && <p className="text-xs text-slate-500">Escolha pelo menos um dia da semana (que ainda não passou).</p>}

      {plano && (
        <div className="space-y-3">
          {total ? (
            <ul className="divide-y divide-indigo-100 rounded-xl bg-white text-sm ring-1 ring-indigo-100">
              {datas.map((d) => {
                const novos = plano.get(d) ?? [];
                const ja = jaEscalados.get(d) ?? [];
                if (!novos.length && !ja.length) return null;
                const virouMes =
                  quantosMeses > 1 &&
                  datas.find((x) => (plano.get(x)?.length || jaEscalados.get(x)?.length) && x.slice(0, 7) === d.slice(0, 7)) ===
                    d;
                return (
                  <li key={d} className="px-3 py-2">
                    {virouMes && (
                      <p className="pb-1 text-xs font-semibold tracking-wide text-indigo-700 uppercase">
                        {maiuscula(nomeDoMes(d.slice(0, 7)))}
                      </p>
                    )}
                    <div className="flex gap-3">
                      <span className="w-20 shrink-0 font-medium text-slate-700">{rotulo(d)}</span>
                      <span className="min-w-0 flex-1 text-slate-700">
                        {ja.map((m) => (
                          <span key={m} className="mr-1.5 text-slate-400">
                            {nomeDe.get(m) ?? "?"}
                          </span>
                        ))}
                        {novos.map((m) => (
                          <span
                            key={m}
                            className="mr-1.5 inline-block rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-800"
                          >
                            {nomeDe.get(m)}
                          </span>
                        ))}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">Esses dias já estão completos. Nada para sortear.</p>
          )}
          {total > 0 && <p className="text-xs text-slate-500">Em destaque: quem foi sorteado. Em cinza: quem já estava.</p>}
          {erro && <p className="text-sm text-red-600">{erro}</p>}
          <div className="flex flex-wrap gap-2">
            {total > 0 && (
              <button
                type="button"
                className="botao"
                disabled={salvando}
                onClick={() =>
                  iniciar(async () => {
                    const r = await salvarEscalaSorteada(
                      departamentoId,
                      [...plano.entries()].map(([data, membros]) => ({ data, membros })),
                    );
                    if (r.erro) return setErro(r.erro);
                    fechar();
                    router.refresh();
                  })
                }
              >
                {salvando ? "Salvando…" : "Salvar escala"}
              </button>
            )}
            <button type="button" className="botao-secundario" onClick={sortear} disabled={salvando}>
              <Shuffle size={15} /> Sortear de novo
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
