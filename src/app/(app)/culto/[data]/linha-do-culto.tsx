"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/avatar";
import type { EtapaMontada } from "@/lib/culto";
import { ExternalLink } from "lucide-react";
import { horaCurta } from "@/lib/datas";
import { capaProvai, linkProvai } from "@/lib/provai";
import type { ProvaiEVede } from "@/lib/tipos";

const PARTES = { escola: "Escola Sabatina", culto: "Culto" } as const;

/** Cores de "evento de calendário" por origem (departamento). */
const CORES = [
  { chave: "música", barra: "bg-amber-500", fundo: "bg-amber-50", texto: "text-amber-900", sub: "text-amber-700" },
  { chave: "escola", barra: "bg-teal-500", fundo: "bg-teal-50", texto: "text-teal-900", sub: "text-teal-700" },
  { chave: "comunica", barra: "bg-sky-500", fundo: "bg-sky-50", texto: "text-sky-900", sub: "text-sky-700" },
  { chave: "criança", barra: "bg-pink-500", fundo: "bg-pink-50", texto: "text-pink-900", sub: "text-pink-700" },
  { chave: "mordomia", barra: "bg-emerald-500", fundo: "bg-emerald-50", texto: "text-emerald-900", sub: "text-emerald-700" },
  { chave: "pregação", barra: "bg-indigo-500", fundo: "bg-indigo-50", texto: "text-indigo-900", sub: "text-indigo-700" },
];
const NEUTRA = { barra: "bg-slate-400", fundo: "bg-slate-50", texto: "text-slate-800", sub: "text-slate-500" };

function corDa(e: EtapaMontada) {
  const nome = (e.fonte?.tipo === "pregacao" ? "pregação" : (e.origem ?? "")).toLowerCase();
  return CORES.find((c) => nome.includes(c.chave)) ?? NEUTRA;
}

const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

/** Altura do bloco: proporcional à duração, com um mínimo para dar para tocar. */
const PX_POR_MIN = 2.2;
const ALTURA_MIN = 48;

function agoraBrasilia() {
  const p = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false })
    .format(new Date())
    .split(":");
  return Number(p[0]) * 60 + Number(p[1]);
}

/** Linha do tempo do culto no estilo de agenda de calendário; tocar no bloco mostra quem participa. */
const ehProvai = (titulo: string) =>
  titulo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .includes("provai e vede");

export function LinhaDoCulto({
  etapas,
  ehHoje = false,
  provai = null,
}: {
  etapas: EtapaMontada[];
  ehHoje?: boolean;
  /** Vídeo oficial do Provai e Vede deste sábado (para a sonoplastia). */
  provai?: Pick<ProvaiEVede, "video_id" | "titulo"> | null;
}) {
  const [aberta, setAberta] = useState<string | null>(null);
  const [agora, setAgora] = useState<number | null>(null);

  useEffect(() => {
    if (!ehHoje) return;
    setAgora(agoraBrasilia());
    const t = setInterval(() => setAgora(agoraBrasilia()), 60_000);
    return () => clearInterval(t);
  }, [ehHoje]);

  // Início e fim de cada etapa (o fim é o começo da próxima; a última dura 10 min).
  const comTempo = etapas.map((e, i) => {
    const ini = e.horario ? minutos(e.horario) : null;
    const prox = etapas.slice(i + 1).find((x) => x.horario)?.horario;
    const fim = ini === null ? null : prox ? minutos(prox) : ini + 10;
    return { e, ini, fim };
  });

  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
      {(["escola", "culto"] as const).map((parte) => {
        const lista = comTempo.filter((x) => x.e.parte === parte);
        if (!lista.length) return null;
        return (
          <section key={parte}>
            <div className="flex items-center border-y border-slate-100 bg-slate-50/80 first:border-t-0">
              <h2 className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">{PARTES[parte]}</h2>
            </div>
            <ol>
              {lista.map(({ e, ini, fim }) => {
                const ativa = aberta === e.id;
                const tem = e.pessoas.length > 0;
                const cor = corDa(e);
                const altura = ini !== null && fim !== null ? Math.max(ALTURA_MIN, (fim - ini) * PX_POR_MIN) : ALTURA_MIN;
                const pctAgora =
                  agora !== null && ini !== null && fim !== null && agora >= ini && agora < fim
                    ? ((agora - ini) / (fim - ini)) * 100
                    : null;
                return (
                  <li key={e.id} className="relative flex border-t border-slate-100 first:border-t-0">
                    {/* régua de horas */}
                    <span className="w-14 shrink-0 pt-1.5 pr-2 text-right text-[11px] font-medium text-slate-400 tabular-nums">
                      {e.horario ? horaCurta(e.horario) : ""}
                    </span>
                    <div className="min-w-0 flex-1 border-l border-slate-100 py-1 pr-2 pl-1.5">
                      <button
                        type="button"
                        disabled={!tem}
                        onClick={() => setAberta(ativa ? null : e.id)}
                        aria-expanded={tem ? ativa : undefined}
                        style={{ minHeight: ativa ? undefined : altura - 8 }}
                        className={`relative flex w-full overflow-hidden rounded-lg text-left transition ${cor.fundo} ${
                          tem ? "active:brightness-95" : "cursor-default opacity-70"
                        }`}
                      >
                        <span className={`w-1 shrink-0 ${cor.barra}`} />
                        <span className="min-w-0 flex-1 px-2.5 py-1.5">
                          <span className={`block text-sm leading-5 font-semibold ${cor.texto}`}>{e.titulo}</span>
                          {tem && !ativa && (
                            <span className={`mt-0.5 block text-xs leading-4 ${cor.sub}`}>
                              {e.pessoas.map((p) => (p.funcao ? `${p.nome} (${p.funcao})` : p.nome)).join(", ")}
                            </span>
                          )}
                          {ativa && (
                            <span className="mt-2 block space-y-1.5">
                              {e.pessoas.map((p, j) => (
                                <span key={`${p.nome}-${j}`} className="flex items-center gap-2">
                                  <Avatar nome={p.nome} foto={p.foto_url ?? null} tamanho={28} />
                                  <span className="min-w-0">
                                    <span className={`block text-sm font-medium ${cor.texto}`}>{p.nome}</span>
                                    {p.funcao && <span className={`block text-[11px] ${cor.sub}`}>{p.funcao}</span>}
                                  </span>
                                </span>
                              ))}
                              {e.origem && <span className={`block pt-1 text-[11px] ${cor.sub}`}>Da escala: {e.origem}</span>}
                            </span>
                          )}
                        </span>
                      </button>
                      {provai && ehProvai(e.titulo) && (
                        <a
                          href={linkProvai(provai.video_id)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-1.5 transition hover:border-emerald-300 hover:bg-emerald-50/40"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element -- capa servida pelo YouTube */}
                          <img src={capaProvai(provai.video_id)} alt="" className="aspect-video w-28 shrink-0 rounded-md object-cover" loading="lazy" />
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-2 block text-sm leading-5 font-medium text-slate-900">{provai.titulo}</span>
                            <span className="mt-0.5 flex items-center gap-1 text-xs text-emerald-700">
                              Abrir no YouTube <ExternalLink size={12} />
                            </span>
                          </span>
                        </a>
                      )}
                    </div>
                    {pctAgora !== null && (
                      <span
                        className="pointer-events-none absolute right-0 left-12 flex items-center"
                        style={{ top: `${pctAgora}%` }}
                      >
                        <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                        <span className="h-0.5 flex-1 bg-red-500" />
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
