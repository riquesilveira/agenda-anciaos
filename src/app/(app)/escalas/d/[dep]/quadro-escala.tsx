"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Bell, CalendarClock, Check, Copy, ExternalLink, PlayCircle, ChevronLeft, ChevronRight, GripVertical, MessageCircle, Pencil, Plus, X } from "lucide-react";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { Avatar } from "@/components/avatar";
import { BotaoConfirmar } from "@/components/botao-confirmar";
import { DeslizarMes } from "@/components/deslizar-mes";
import { Moldura } from "@/components/moldura";
import { dataLonga, fimDe, horaCurta, maiuscula } from "@/lib/datas";
import { mensagemAvisoEscala } from "@/lib/escalas";
import { ehMensagemMusical, ehMusica } from "@/lib/culto";
import { capaProvai, linkProvai } from "@/lib/provai";
import { linkWhatsapp } from "@/lib/resumo";
import type { EscalaDia, EscalaDiaPessoa, MembroDepartamento, Programacao } from "@/lib/tipos";
import {
  adicionarMembro,
  editarMembro,
  avisoPessoa,
  escalarNaData,
  excluirDiaEscala,
  removerMembro,
  removerPessoaDia,
  salvarMensagemMusical,
  trocarPessoaDia,
} from "../../../acoes";
import { FormDia } from "./form-dia";
import { EscalaAutomatica } from "./escala-automatica";
import { CampoDiasDisponiveis, resumoDias } from "./dias-disponiveis";
import { podeNoDia } from "@/lib/sorteio";

/**
 * Escala de um departamento: equipe de um lado e o calendário do mês.
 * Computador: arrastar o nome até o dia. Celular: tocar no nome e depois no dia.
 * Tocar num dia abre, logo abaixo, quem está escalado (função, avisar, tirar).
 */
export function QuadroEscala({
  departamento,
  membros,
  diasIniciais,
  diasPeriodo,
  podeEditar,
  hoje,
  mes,
  programacoes,
  provai = {},
  diaInicial,
  abas,
  cabecalho,
  compartilhar,
  modeloMensagem,
}: {
  departamento: { id: string; nome: string };
  membros: MembroDepartamento[];
  diasIniciais: EscalaDia[];
  /** Dias deste mês e dos próximos (escala automática de vários meses). */
  diasPeriodo?: EscalaDia[];
  podeEditar: boolean;
  hoje: string;
  mes: string; // yyyy-MM
  /** Programações locais da igreja no mês (só para consulta). */
  programacoes: Programacao[];
  /** Sonoplastia: vídeo do Provai e Vede de cada sábado (data -> vídeo). */
  provai?: Record<string, { video_id: string; titulo: string }>;
  /** Dia para abrir já selecionado (ex: vindo do lembrete de véspera). */
  diaInicial?: string | null;
  /** Endereço do site, para montar o link pessoal do associado. */
  urlBase: string;
  /** Abas das escalas (Pregação, departamentos), logo abaixo do mês. */
  abas: React.ReactNode;
  /** Mês + navegação. */
  cabecalho: React.ReactNode;
  /** Botão "Compartilhar a escala" (fica embaixo da equipe). */
  compartilhar?: React.ReactNode;
  /** Mensagem padrão do aviso escrita pelo líder (null = texto do sistema). */
  modeloMensagem: string | null;
}) {
  const router = useRouter();
  const [dias, setDias] = useState(diasIniciais);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  // Música: cada dia tem a Equipe de Louvor e a Mensagem musical; tocar num nome escala na área escolhida.
  const musica = ehMusica(departamento.nome);
  // A mensagem musical é um nome escrito à mão (quase sempre alguém de fora); a equipe entra no louvor.
  const funcaoDaArea: string | null = null;
  const foraDaEquipe = (data: string) => {
    const ativos = new Set(membros.map((m) => m.id));
    return pessoasDoDia(data).filter((p) => !ativos.has(p.membro_id));
  };
  const daArea = (p: { funcao: string | null }, a: "louvor" | "mensagem") => ehMensagemMusical(p.funcao) === (a === "mensagem");
  const [alvo, setAlvo] = useState<string | null>(null);
  const [aberto, setAberto] = useState<string | null>(() => {
    if (diaInicial?.startsWith(mes)) return diaInicial;
    if (hoje.startsWith(mes)) return hoje;
    return diasIniciais[0]?.data ?? null;
  });
  const [erro, setErro] = useState("");
  const [editandoMembro, setEditandoMembro] = useState<string | null>(null);
  const [erroMembro, setErroMembro] = useState("");
  const modelo = modeloMensagem;
  // "Avisar todos": fila de pessoas a avisar, uma de cada vez.
  const [fila, setFila] = useState<string[] | null>(null);
  const [, iniciar] = useTransition();
  const membroPorId = useMemo(() => new Map(membros.map((m) => [m.id, m])), [membros]);

  useEffect(() => setDias(diasIniciais), [diasIniciais]);

  const grade = useMemo(() => {
    const inicio = parseISO(`${mes}-01`);
    return eachDayOfInterval({ start: startOfWeek(startOfMonth(inicio)), end: endOfWeek(endOfMonth(inicio)) }).map((d) => format(d, "yyyy-MM-dd"));
  }, [mes]);
  const porData = useMemo(() => {
    const mapa = new Map<string, EscalaDia[]>();
    for (const d of dias) mapa.set(d.data, [...(mapa.get(d.data) ?? []), d]);
    return mapa;
  }, [dias]);
  const pessoasDoDia = (data: string) => (porData.get(data) ?? []).flatMap((d) => d.pessoas ?? []);
  const mensagemDoDia = (data: string) => (porData.get(data) ?? []).find((d) => d.mensagem_musical)?.mensagem_musical ?? null;
  function salvarMensagem(data: string, nome: string) {
    const valor = nome.replace(/\s+/g, " ").trim() || null;
    if (valor === mensagemDoDia(data)) return;
    const existente = porData.get(data)?.[0];
    const tmpDia = existente?.id ?? `tmp-dia-${data}`;
    setDias((ds) =>
      existente
        ? ds.map((d) => (d.id === existente.id ? { ...d, mensagem_musical: valor } : d))
        : valor
          ? [...ds, { id: tmpDia, departamento_id: departamento.id, data, horario: null, titulo: null, observacao: null, mensagem_musical: valor, pessoas: [] }]
          : ds,
    );
    iniciar(async () => {
      const r = await salvarMensagemMusical(departamento.id, data, valor ?? "");
      if (r.erro) {
        setErro(r.erro);
        return;
      }
      if (!existente && r.diaId) setDias((ds) => ds.map((d) => (d.id === tmpDia ? { ...d, id: r.diaId! } : d)));
    });
  }
  // Programações do dia só para quem monta a escala (líder ou ancião); para os outros, a tela fica mais limpa.
  const eventosDoDia = (data: string) =>
    !podeEditar ? [] : programacoes.filter((p) => p.data <= data && fimDe(p) >= data).sort((a, b) => (a.hora_inicio ?? "").localeCompare(b.hora_inicio ?? ""));

  function escalar(data: string, membroId: string, funcao: string | null = funcaoDaArea) {
    const membro = membroPorId.get(membroId);
    if (!membro) return;
    setSelecionado(null);
    setAberto(data);
    const tmpPessoa = `tmp-${Date.now()}`;
    const existente = porData.get(data)?.[0];
    const tmpDia = existente?.id ?? `tmp-dia-${data}`;
    const pessoa: EscalaDiaPessoa = {
      id: tmpPessoa,
      escala_dia_id: tmpDia,
      membro_id: membroId,
      funcao,
      avisado_em: null,
      ordem: 999,
      resposta: null,
      respondido_em: null,
      lembrete_enviado_em: null,
      conta_avisada_em: null,
      created_at: new Date().toISOString(),
      membro,
    };
    setDias((ds) =>
      existente
        ? ds.map((d) => (d.id === existente.id ? { ...d, pessoas: [...(d.pessoas ?? []), pessoa] } : d))
        : [...ds, { id: tmpDia, departamento_id: departamento.id, data, horario: null, titulo: null, observacao: null, pessoas: [pessoa] }],
    );
    iniciar(async () => {
      const r = await escalarNaData(departamento.id, data, membroId, funcao);
      if (r.erro || !r.diaId || !r.pessoaId) {
        setErro(r.erro ?? "Não foi possível escalar.");
        setDias((ds) =>
          ds.map((d) => ({ ...d, pessoas: (d.pessoas ?? []).filter((p) => p.id !== tmpPessoa) })).filter((d) => !(d.id === tmpDia && !existente)),
        );
        return;
      }
      setDias((ds) =>
        ds.map((d) =>
          d.id === tmpDia
            ? { ...d, id: r.diaId!, pessoas: (d.pessoas ?? []).map((p) => (p.id === tmpPessoa ? { ...p, id: r.pessoaId!, escala_dia_id: r.diaId! } : p)) }
            : d,
        ),
      );
    });
  }

  function mudarPessoa(pessoaId: string, mudanca: Partial<EscalaDiaPessoa>) {
    setDias((ds) => ds.map((d) => ({ ...d, pessoas: (d.pessoas ?? []).map((p) => (p.id === pessoaId ? { ...p, ...mudanca } : p)) })));
  }

  const [trocando, setTrocando] = useState<string | null>(null);
  function trocar(pessoa: EscalaDiaPessoa, membroId: string) {
    const membro = membroPorId.get(membroId);
    if (!membro) return;
    setTrocando(null);
    const antes = pessoa;
    mudarPessoa(pessoa.id, { membro_id: membroId, membro, avisado_em: null, resposta: null, respondido_em: null, lembrete_enviado_em: null });
    iniciar(async () => {
      const r = await trocarPessoaDia(pessoa.id, membroId);
      if (r.erro) {
        setErro(r.erro);
        mudarPessoa(pessoa.id, antes);
      }
    });
  }

  function tirar(pessoaId: string) {
    setDias((ds) => ds.map((d) => ({ ...d, pessoas: (d.pessoas ?? []).filter((p) => p.id !== pessoaId) })));
    if (!pessoaId.startsWith("tmp-")) iniciar(() => removerPessoaDia(pessoaId));
  }

  const diasAbertos = aberto ? (porData.get(aberto) ?? []) : [];
  const automatico = (p: EscalaDiaPessoa) => Boolean((p.membro ?? membroPorId.get(p.membro_id))?.lembretes_ativos_em);
  // Quem já respondeu, já foi avisado ou vai receber o lembrete automático não precisa de WhatsApp.
  const pendentesDe = (data: string) =>
    pessoasDoDia(data).filter((p) => !p.avisado_em && !p.resposta && !p.id.startsWith("tmp-") && !(automatico(p) && data > hoje));
  const amanha = format(new Date(parseISO(hoje).getTime() + 86_400_000), "yyyy-MM-dd");
  const atalhos = [
    { data: hoje, rotulo: "Hoje" },
    { data: amanha, rotulo: "Amanhã" },
  ].filter((a) => a.data.startsWith(mes) && pendentesDe(a.data).length > 0);

  // No celular a janela só abre quando a pessoa toca num dia (ou vem pelo link de um dia).
  const [folhaPedida, setFolhaPedida] = useState(Boolean(diaInicial));
  function abrirDia(data: string) {
    setAberto(data);
    setFolhaPedida(true);
    setFila(null);
    setTrocando(null);
  }

  // Celular: o dia abre numa janela por baixo; a barra de navegação some enquanto ela está aberta.
  const [celular, setCelular] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const ver = () => setCelular(mq.matches);
    ver();
    mq.addEventListener("change", ver);
    return () => mq.removeEventListener("change", ver);
  }, []);
  const folha = celular && aberto !== null && folhaPedida;
  useEffect(() => {
    if (!folha) return;
    document.body.setAttribute("data-folha-aberta", "");
    document.body.style.overflow = "hidden";
    return () => {
      document.body.removeAttribute("data-folha-aberta");
      document.body.style.overflow = "";
    };
  }, [folha]);

  // Setas da janela: dia anterior/seguinte do mês que já tem escala ou é dia de culto (qua, sáb, dom).
  const diasNavegaveis = useMemo(() => {
    const set = new Set(dias.filter((d) => d.data.startsWith(mes)).map((d) => d.data));
    for (const d of grade) if (d.startsWith(mes) && [0, 3, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay())) set.add(d);
    return [...set].sort();
  }, [dias, grade, mes]);
  const vizinho = (passo: -1 | 1) => {
    if (!aberto) return null;
    const lista = passo === 1 ? diasNavegaveis.filter((d) => d > aberto) : diasNavegaveis.filter((d) => d < aberto).reverse();
    return lista[0] ?? null;
  };

  // "lateral": computador (nomes para arrastar). "lista": celular, um por linha,
  // com Escalar (no dia aberto), lembrete, editar e remover.
  const equipe = (modo: "lateral" | "lista") => (
    <>
      <div>
        <h2 className="font-semibold">Equipe de {departamento.nome}</h2>
        {modo === "lateral" && <p className="text-xs text-slate-500">Arraste um nome até o dia.</p>}
      </div>
      <ul className={modo === "lateral" ? "flex flex-col gap-2" : "divide-y divide-slate-100"}>
        {membros.map((m) =>
          editandoMembro === m.id ? (
            <li key={m.id} className="w-full">
              <form
                // onSubmit (e não action=) para não apagar o que foi digitado se der erro
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await editarMembro(new FormData(e.currentTarget));
                  if (r.erro) return setErroMembro(r.erro);
                  setErroMembro("");
                  setEditandoMembro(null);
                  router.refresh();
                }}
                className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/50 p-2"
              >
                <input type="hidden" name="id" value={m.id} />
                <label className="block text-xs font-medium text-slate-600">
                  Nome
                  <input className="campo mt-0.5" name="nome" defaultValue={m.nome} required autoFocus />
                </label>
                <CampoDiasDisponiveis padrao={m.dias_disponiveis} />
                {erroMembro && <p className="text-xs text-red-600">{erroMembro}</p>}
                <div className="flex gap-2">
                  <button className="botao flex-1 py-1.5">Salvar</button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditandoMembro(null);
                      setErroMembro("");
                    }}
                    className="botao-secundario flex-1 py-1.5"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </li>
          ) : modo === "lista" ? (
            <li key={m.id} className="flex items-center gap-2 py-2">
              <Avatar nome={m.nome} foto={m.foto_url} tamanho={34} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-slate-800">{m.nome}</span>
                {resumoDias(m.dias_disponiveis) && <span className="block text-[11px] text-slate-500">{resumoDias(m.dias_disponiveis)}</span>}
              </span>
              <button type="button" onClick={() => setEditandoMembro(m.id)} aria-label={`Editar ${m.nome}`} className="rounded-lg p-2 text-slate-400">
                <Pencil size={16} />
              </button>
              <form action={removerMembro}>
                <input type="hidden" name="id" value={m.id} />
                <BotaoConfirmar
                  mensagem={`Tirar ${m.nome} da equipe? Ele continua nas escalas já feitas.`}
                  rotulo={`Tirar ${m.nome}`}
                  className="rounded-lg p-2 text-slate-400 hover:text-red-600"
                >
                  <X size={16} />
                </BotaoConfirmar>
              </form>
            </li>
          ) : (
            <li key={m.id} className="group flex items-center gap-1">
              <button
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", m.id);
                  e.dataTransfer.effectAllowed = "copy";
                }}
                onClick={() => setSelecionado((s) => (s === m.id ? null : m.id))}
                className={`flex flex-1 cursor-grab items-center gap-1.5 rounded-full border py-1 pr-3 pl-1 text-sm transition active:cursor-grabbing ${
                  selecionado === m.id
                    ? "border-indigo-600 bg-indigo-600 text-white shadow"
                    : "border-slate-300 bg-white text-slate-700 hover:border-indigo-400"
                }`}
              >
                <Avatar nome={m.nome} foto={m.foto_url} tamanho={22} />
                {m.nome}
                <GripVertical size={14} className="ml-auto opacity-30" />
              </button>
              <button
                type="button"
                onClick={() => setEditandoMembro(m.id)}
                title={`Editar ${m.nome}`}
                aria-label={`Editar ${m.nome}`}
                className="rounded p-1 text-slate-400 opacity-0 group-hover:opacity-100 hover:text-indigo-600"
              >
                <Pencil size={14} />
              </button>
              <form action={removerMembro} className="opacity-0 group-hover:opacity-100">
                <input type="hidden" name="id" value={m.id} />
                <BotaoConfirmar
                  mensagem={`Tirar ${m.nome} da equipe? Ele continua nas escalas já feitas.`}
                  rotulo={`Tirar ${m.nome}`}
                  className="rounded p-1 text-slate-400 hover:text-red-600"
                >
                  <X size={14} />
                </BotaoConfirmar>
              </form>
            </li>
          ),
        )}
      </ul>
      <details className="group border-t border-slate-100 pt-3" open={membros.length === 0}>
        {/* Fechado: botão verde. Aberto: só um título e um "Fechar" pequeno, para não parecer outro campo. */}
        <summary className="flex cursor-pointer list-none items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 group-open:justify-between group-open:rounded-none group-open:bg-transparent group-open:px-0 group-open:py-1 group-open:text-slate-800 group-open:shadow-none group-open:hover:bg-transparent [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2 group-open:hidden">
            <Plus size={18} /> Adicionar associado
          </span>
          <span className="hidden text-sm font-semibold group-open:inline">Novo associado</span>
          <span className="hidden items-center gap-1 text-xs font-medium text-slate-500 group-open:inline-flex">
            <X size={14} /> Fechar
          </span>
        </summary>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const formulario = e.currentTarget;
            const r = await adicionarMembro(new FormData(formulario));
            if (r.erro) return setErroMembro(r.erro);
            setErroMembro("");
            formulario.reset();
            router.refresh();
          }}
          className="space-y-2 pt-2"
        >
          <input type="hidden" name="departamento_id" value={departamento.id} />
          <input className="campo" name="nome" placeholder="Nome" required />
          <CampoDiasDisponiveis />
          {erroMembro && !editandoMembro && <p className="text-xs text-red-600">{erroMembro}</p>}
          <button className="botao w-full bg-emerald-600 py-2.5 hover:bg-emerald-700">
            <Plus size={18} /> Adicionar à equipe
          </button>
        </form>
      </details>
    </>
  );

  const equipeECompartilhar = (modo: "lateral" | "lista") => (
    <>
      {equipe(modo)}
      {compartilhar && <div className="border-t border-slate-100 pt-3">{compartilhar}</div>}
    </>
  );

  return (
    <div className="space-y-4">
      {erro && (
        <p className="flex items-center justify-between rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {erro}
          <button onClick={() => setErro("")} aria-label="Fechar">
            <X size={16} />
          </button>
        </p>
      )}

      <Moldura lateral={podeEditar ? <div className="space-y-3">{equipeECompartilhar("lateral")}</div> : compartilhar}>
        {cabecalho}
        <div className="px-4 pb-3 sm:px-5">{abas}</div>
        {podeEditar && membros.length > 0 && (
          <div className="px-4 pb-3 sm:px-5">
            <EscalaAutomatica departamentoId={departamento.id} mes={mes} hoje={hoje} membros={membros} dias={diasPeriodo ?? dias} />
          </div>
        )}
        {!podeEditar && compartilhar && <div className="px-4 pb-3 lg:hidden">{compartilhar}</div>}
        {podeEditar && atalhos.length > 0 && (
          <div className="flex flex-wrap gap-2 px-4 pb-3 sm:px-5">
            {atalhos.map((a) => (
              <button
                key={a.data}
                type="button"
                onClick={() => abrirDia(a.data)}
                className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-100"
              >
                <MessageCircle size={15} />
                {a.rotulo}: {pendentesDe(a.data).length} para avisar
              </button>
            ))}
          </div>
        )}

        {/* ----- Calendário do mês (arrastar para o lado troca o mês) ----- */}
        <DeslizarMes
          mes={mes}
          anterior={`/escalas/d/${departamento.id}?mes=${format(addMonths(parseISO(`${mes}-01`), -1), "yyyy-MM")}`}
          proximo={`/escalas/d/${departamento.id}?mes=${format(addMonths(parseISO(`${mes}-01`), 1), "yyyy-MM")}`}
        >
          {/* Escala em linhas: um dia por linha, com espaço para os nomes por extenso. */}
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {diasNavegaveis.map((data) => {
              const pessoas = pessoasDoDia(data);
              const eventos = eventosDoDia(data);
              const infoDia = (porData.get(data) ?? []).find((d) => d.titulo || d.horario);
              const ehAberto = aberto === data;
              const destacado = alvo === data;
              const dt = parseISO(data);
              const passou = data < hoje;
              return (
                <li key={data}>
                  <button
                    type="button"
                    onDragOver={(e) => {
                      if (!podeEditar) return;
                      e.preventDefault();
                      setAlvo(data);
                    }}
                    onDragLeave={() => setAlvo((a) => (a === data ? null : a))}
                    onDrop={(e) => {
                      e.preventDefault();
                      setAlvo(null);
                      const id = e.dataTransfer.getData("text/plain");
                      if (id) escalar(data, id);
                    }}
                    onClick={() => {
                      if (selecionado && podeEditar) escalar(data, selecionado);
                      else if (window.innerWidth < 1024) abrirDia(data);
                      else {
                        setAberto(data);
                        setFila(null);
                      }
                    }}
                    className={`flex w-full items-stretch gap-3 px-3 py-2.5 text-left transition sm:px-5 ${passou ? "opacity-55" : ""} ${
                      destacado
                        ? "bg-indigo-50 ring-2 ring-indigo-500 ring-inset"
                        : ehAberto && !celular
                          ? "bg-indigo-50/60"
                          : "hover:bg-slate-50 active:bg-slate-100"
                    } ${selecionado && podeEditar ? "cursor-copy" : ""}`}
                  >
                    <span
                      className={`flex w-12 shrink-0 flex-col items-center justify-center rounded-xl py-1 ${
                        data === hoje ? "bg-indigo-600 text-white" : "bg-slate-50 text-slate-700"
                      }`}
                    >
                      <span className={`text-[10px] font-semibold uppercase ${data === hoje ? "text-indigo-100" : "text-slate-500"}`}>
                        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][dt.getDay()]}
                      </span>
                      <span className="text-lg leading-6 font-bold">{format(dt, "d")}</span>
                    </span>
                    <span className="min-w-0 flex-1 space-y-1 self-center">
                      {eventos.length > 0 && (
                        <span className="flex flex-wrap gap-1">
                          {eventos.map((e) => (
                            <span
                              key={e.id}
                              className="inline-flex max-w-full items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-900 ring-1 ring-amber-200"
                            >
                              <CalendarClock size={12} className="shrink-0 text-amber-600" />
                              <span className="truncate">
                                {e.titulo}
                                {e.hora_inicio ? ` · ${horaCurta(e.hora_inicio)}` : ""}
                              </span>
                            </span>
                          ))}
                        </span>
                      )}
                      {infoDia && (
                        <span className="block truncate text-xs text-slate-500">
                          {[infoDia.titulo, infoDia.horario ? horaCurta(infoDia.horario) : null].filter(Boolean).join(" · ")}
                        </span>
                      )}
                      {pessoas.length ? (
                        <span className="block space-y-1">
                          {(musica
                            ? ([
                                ["Louvor", pessoas.filter((p) => daArea(p, "louvor"))],
                                ["Mensagem Musical:", pessoas.filter((p) => daArea(p, "mensagem"))],
                              ] as const)
                            : ([[null, pessoas]] as const)
                          )
                            .filter(([, lista]) => lista.length)
                            .map(([rotulo, lista]) => (
                              <span key={rotulo ?? "todos"} className="flex flex-wrap items-center gap-1.5">
                                {rotulo && <span className="w-full text-[10px] font-semibold tracking-wide text-slate-400 uppercase sm:w-auto">{rotulo}</span>}
                                {lista.map((p) => {
                                  const nome = p.membro?.nome ?? membroPorId.get(p.membro_id)?.nome ?? "?";
                                  return (
                                    <span
                                      key={p.id}
                                      className={`inline-flex items-center gap-1.5 rounded-full py-0.5 pr-2.5 pl-0.5 text-sm font-medium ${
                                        p.resposta === "recusado"
                                          ? "bg-red-50 text-red-700 line-through"
                                          : p.avisado_em || p.resposta === "confirmado"
                                            ? "bg-emerald-50 text-emerald-800"
                                            : "bg-indigo-50 text-indigo-900"
                                      }`}
                                    >
                                      <Avatar nome={nome} foto={p.membro?.foto_url ?? membroPorId.get(p.membro_id)?.foto_url} tamanho={22} />
                                      {nome}
                                      {p.funcao && !(musica && ehMensagemMusical(p.funcao)) && (
                                        <span className="text-xs font-normal opacity-70">{p.funcao}</span>
                                      )}
                                    </span>
                                  );
                                })}
                              </span>
                            ))}
                        </span>
                      ) : (
                        <span className="block text-sm text-slate-400">
                          {podeEditar ? (celular ? "Toque para escalar" : "Clique ou arraste um nome até aqui") : "Ninguém escalado"}
                        </span>
                      )}
                      {provai[data] && (
                        <span className="flex min-w-0 items-center gap-1 text-xs text-slate-600">
                          <PlayCircle size={13} className="shrink-0 text-red-600" />
                          <span className="truncate">
                            <b className="font-semibold">Provai e Vede:</b> {provai[data].titulo}
                          </span>
                        </span>
                      )}
                      {musica && mensagemDoDia(data) && (
                        <span className="block truncate text-sm text-slate-700">
                          <span className="mr-1 text-[10px] font-semibold tracking-wide text-slate-400 uppercase">Mensagem Musical:</span>
                          {mensagemDoDia(data)}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
            {diasNavegaveis.length === 0 && <li className="px-5 py-6 text-center text-sm text-slate-500">Nenhum dia neste mês.</li>}
          </ul>
        </DeslizarMes>
      </Moldura>

      {/* ----- Dia aberto ----- */}
      {folha && <button type="button" aria-label="Fechar" className="fixed inset-0 z-40 bg-slate-900/40" onClick={() => setFolhaPedida(false)} />}
      {/* No celular o dia só aparece na janela (ao tocar numa data); no computador fica abaixo do calendário. */}
      {aberto && (!celular || folha) && (
        <section
          id="painel-dia"
          className={
            folha
              ? "fixed inset-x-0 bottom-0 z-50 max-h-[88dvh] space-y-3 overflow-y-auto overscroll-contain rounded-t-3xl bg-white px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl"
              : "cartao scroll-mt-20 space-y-3"
          }
        >
          {folha && (
            <>
              <div className="relative flex h-6 items-start justify-center">
                <div className="mt-0.5 h-1.5 w-10 rounded-full bg-slate-200" />
                <button
                  type="button"
                  aria-label="Fechar"
                  onClick={() => setFolhaPedida(false)}
                  className="absolute -top-1 -right-2 rounded-full p-2 text-slate-400 active:bg-slate-100"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="sticky -top-2 z-10 -mx-4 flex items-center gap-1 border-b border-slate-100 bg-white px-2 py-2">
                <button
                  type="button"
                  aria-label="Dia anterior"
                  disabled={!vizinho(-1)}
                  onClick={() => vizinho(-1) && abrirDia(vizinho(-1)!)}
                  className="rounded-lg p-2 text-slate-600 active:bg-slate-100 disabled:opacity-30"
                >
                  <ChevronLeft size={22} />
                </button>
                <h2 className="min-w-0 flex-1 truncate text-center font-semibold">{maiuscula(dataLonga(aberto))}</h2>
                <button
                  type="button"
                  aria-label="Próximo dia"
                  disabled={!vizinho(1)}
                  onClick={() => vizinho(1) && abrirDia(vizinho(1)!)}
                  className="rounded-lg p-2 text-slate-600 active:bg-slate-100 disabled:opacity-30"
                >
                  <ChevronRight size={22} />
                </button>
              </div>
            </>
          )}
          {/* Celular (janela) de quem escala: o Provai e Vede do sábado logo no topo (Sonoplastia). */}
          {folha && podeEditar && provai[aberto] && <CartaoProvai video={provai[aberto]} />}
          {/* Música no celular: a mensagem musical (nome de fora) logo acima da equipe. */}
          {folha && podeEditar && musica && (
            <div className="space-y-1.5 rounded-xl p-2 ring-1 ring-slate-200">
              <p className="text-sm font-semibold text-slate-800">Mensagem musical</p>
              <CampoMensagemMusical key={aberto} valor={mensagemDoDia(aberto) ?? ""} podeEditar onSalvar={(nome) => salvarMensagem(aberto, nome)} />
            </div>
          )}
          {/* Celular (janela) de quem escala: só a equipe e o Confirmar; quem só vê continua vendo a lista. */}
          {!(folha && podeEditar) && (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  {!folha && <h2 className="font-semibold">{maiuscula(dataLonga(aberto))}</h2>}
                  {diasAbertos.map((d) => (
                    <p key={d.id} className="text-xs text-slate-500">
                      {d.titulo || "Escala"}
                      {d.horario && ` · ${horaCurta(d.horario)}`}
                      {d.observacao && ` · ${d.observacao}`}
                    </p>
                  ))}
                </div>
                {podeEditar && diasAbertos[0] && !diasAbertos[0].id.startsWith("tmp-") && (
                  <div className="relative flex items-center gap-1">
                    <FormDia departamentoId={departamento.id} mesPadrao={mes} dia={diasAbertos[0]} aoSalvar={() => router.refresh()} />
                    <form action={excluirDiaEscala}>
                      <input type="hidden" name="id" value={diasAbertos[0].id} />
                      <BotaoConfirmar
                        mensagem="Limpar a escala deste dia?"
                        rotulo="Limpar o dia"
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <X size={16} />
                      </BotaoConfirmar>
                    </form>
                  </div>
                )}
              </div>

              {podeEditar && !fila && pendentesDe(aberto).length > 0 && (
                <button
                  type="button"
                  onClick={() => setFila(pendentesDe(aberto).map((p) => p.id))}
                  className="botao w-full bg-emerald-600 hover:bg-emerald-700 sm:w-auto"
                >
                  <MessageCircle size={16} /> Avisar todos ({pendentesDe(aberto).length} pendentes)
                </button>
              )}

              {fila &&
                fila.length > 0 &&
                (() => {
                  const p = pessoasDoDia(aberto).find((x) => x.id === fila[0]);
                  if (!p) return null;
                  const nome = p.membro?.nome ?? membroPorId.get(p.membro_id)?.nome ?? "—";
                  const zap = p.membro?.whatsapp ?? membroPorId.get(p.membro_id)?.whatsapp ?? null;
                  const dia = diasAbertos.find((d) => d.id === p.escala_dia_id) ?? diasAbertos[0];
                  const msg = mensagemAvisoEscala({ nome, funcao: p.funcao, dia, departamento: departamento.nome, hoje, modelo });
                  const avancar = () => setFila((f) => (f && f.length > 1 ? f.slice(1) : null));
                  return (
                    <div className="space-y-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3">
                      <p className="text-sm text-emerald-900">
                        Avisando <b>{nome}</b> · {fila.length === 1 ? "último da lista" : `faltam ${fila.length}`}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={linkWhatsapp(zap, msg)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            mudarPessoa(p.id, { avisado_em: new Date().toISOString() });
                            iniciar(() => avisoPessoa(p.id, true));
                            setTimeout(avancar, 300);
                          }}
                          className="botao bg-emerald-600 hover:bg-emerald-700"
                        >
                          <MessageCircle size={16} /> Abrir WhatsApp de {nome}
                        </a>
                        <button type="button" onClick={avancar} className="botao-secundario">
                          Pular
                        </button>
                        <button type="button" onClick={() => setFila(null)} className="botao-secundario">
                          Parar
                        </button>
                      </div>
                      <p className="text-xs text-emerald-800">Envie no WhatsApp e volte aqui: a próxima pessoa já aparece.</p>
                    </div>
                  );
                })()}

              {provai[aberto] && <CartaoProvai video={provai[aberto]} />}

              {eventosDoDia(aberto).length > 0 && (
                <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-2">
                  <p className="text-[11px] font-semibold tracking-wide text-amber-800 uppercase">Programação neste dia</p>
                  {eventosDoDia(aberto).map((e) => (
                    <Link key={e.id} href={`/programacoes/${e.id}`} className="block text-sm text-amber-900 hover:underline">
                      {e.hora_inicio && <b>{horaCurta(e.hora_inicio)} </b>}
                      {e.titulo}
                      {e.departamento?.sigla && <span className="ml-1 text-xs text-amber-700">({e.departamento.sigla})</span>}
                      {e.local && <span className="text-xs text-amber-700"> · {e.local}</span>}
                    </Link>
                  ))}
                </div>
              )}

              {(musica
                ? ([
                    ["louvor", "Equipe de Louvor"],
                    ["mensagem", "Mensagem musical"],
                  ] as const)
                : ([[null, null]] as const)
              ).map(([chave, titulo]) => {
                const lista = pessoasDoDia(aberto).filter((p) => !chave || daArea(p, chave));
                return (
                  <div key={chave ?? "todos"} className={chave ? "space-y-1.5 rounded-xl p-2 ring-1 ring-slate-200" : ""}>
                    {chave && <p className="text-sm font-semibold text-slate-800">{titulo}</p>}
                    {chave === "mensagem" && (
                      <CampoMensagemMusical
                        key={aberto}
                        valor={mensagemDoDia(aberto) ?? ""}
                        podeEditar={podeEditar}
                        onSalvar={(nome) => salvarMensagem(aberto, nome)}
                      />
                    )}
                    <ul className="space-y-1.5">
                      {lista.map((p) => {
                        const dia = diasAbertos.find((d) => d.id === p.escala_dia_id) ?? diasAbertos[0];
                        const nome = p.membro?.nome ?? membroPorId.get(p.membro_id)?.nome ?? "—";
                        const zap = p.membro?.whatsapp ?? membroPorId.get(p.membro_id)?.whatsapp ?? null;
                        const msg = mensagemAvisoEscala({ nome, funcao: p.funcao, dia, departamento: departamento.nome, hoje, modelo });
                        const provisorio = p.id.startsWith("tmp-");
                        return (
                          <li key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-2 py-1.5 text-sm">
                            <Avatar nome={nome} foto={p.membro?.foto_url ?? membroPorId.get(p.membro_id)?.foto_url} tamanho={28} />
                            <span className="font-medium">{nome}</span>
                            {p.resposta === "confirmado" && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800">✓ Confirmou</span>
                            )}
                            {p.resposta === "recusado" && (
                              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-700">Não vai poder</span>
                            )}
                            {!p.resposta && p.lembrete_enviado_em && (
                              <span title="Lembrete automático entregue" className="inline-flex items-center gap-0.5 text-[11px] text-slate-500">
                                <Bell size={11} /> lembrete enviado
                              </span>
                            )}
                            {podeEditar && (
                              <span className="ml-auto flex items-center gap-1">
                                <a
                                  href={linkWhatsapp(zap, msg)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => {
                                    if (!p.avisado_em && !provisorio) {
                                      mudarPessoa(p.id, { avisado_em: new Date().toISOString() });
                                      iniciar(() => avisoPessoa(p.id, true));
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                                >
                                  <MessageCircle size={12} /> Avisar
                                </a>
                                <button
                                  type="button"
                                  title={p.avisado_em ? "Avisado (toque para desmarcar)" : "Marcar como avisado"}
                                  onClick={() => {
                                    if (provisorio) return;
                                    const novo = !p.avisado_em;
                                    mudarPessoa(p.id, { avisado_em: novo ? new Date().toISOString() : null });
                                    iniciar(() => avisoPessoa(p.id, novo));
                                  }}
                                  className={`rounded-md p-1 ${p.avisado_em ? "text-emerald-600" : "text-slate-300 hover:text-slate-500"}`}
                                >
                                  <Check size={16} />
                                </button>
                                {!provisorio && (
                                  <button
                                    type="button"
                                    title={`Trocar ${nome} por outra pessoa`}
                                    aria-label={`Trocar ${nome}`}
                                    onClick={() => setTrocando((t) => (t === p.id ? null : p.id))}
                                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium ${
                                      p.resposta === "recusado"
                                        ? "bg-amber-100 text-amber-800 hover:bg-amber-200"
                                        : "text-slate-500 hover:bg-slate-100 hover:text-indigo-700"
                                    }`}
                                  >
                                    <ArrowLeftRight size={13} /> Trocar
                                  </button>
                                )}
                                <button
                                  type="button"
                                  title={`Tirar ${nome} deste dia`}
                                  aria-label={`Tirar ${nome} deste dia`}
                                  onClick={() => tirar(p.id)}
                                  className="rounded-md p-1 text-slate-400 hover:text-red-600"
                                >
                                  <X size={14} />
                                </button>
                              </span>
                            )}
                            {trocando === p.id && (
                              <select
                                autoFocus
                                defaultValue=""
                                onChange={(e) => e.target.value && trocar(p, e.target.value)}
                                className="campo mt-1 w-full basis-full py-1.5"
                                aria-label={`Trocar ${nome} por`}
                              >
                                <option value="" disabled>
                                  Trocar {nome} por…
                                </option>
                                {membros
                                  .filter((m) => !pessoasDoDia(aberto).some((x) => x.membro_id === m.id))
                                  .map((m) => (
                                    <option key={m.id} value={m.id}>
                                      {m.nome}
                                    </option>
                                  ))}
                              </select>
                            )}
                          </li>
                        );
                      })}
                      {lista.length === 0 && chave !== "mensagem" && (
                        <li className="rounded-lg border border-dashed border-slate-200 px-2 py-3 text-center text-xs text-slate-400">
                          {podeEditar
                            ? chave
                              ? `Ninguém na ${titulo} ainda. Toque aqui e escolha abaixo.`
                              : "Ninguém escalado ainda. Escolha abaixo quem vai."
                            : "Ninguém escalado neste dia."}
                        </li>
                      )}
                    </ul>
                  </div>
                );
              })}
            </>
          )}

          {/* Equipe para escalar: tocar põe no dia; tocar de novo (com ✓) tira. */}
          {podeEditar && (membros.length > 0 || foraDaEquipe(aberto).length > 0) && (
            <div className={`space-y-2 ${folha ? "" : "border-t border-slate-100 pt-3"}`}>
              {/* Escalados que já saíram da equipe: aparecem marcados para poder tirar do dia. */}
              {foraDaEquipe(aberto).length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                  {foraDaEquipe(aberto).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => tirar(p.id)}
                      title="Saiu da equipe. Toque para tirar deste dia."
                      className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-400 bg-slate-500 py-1.5 pr-2.5 pl-1.5 text-left text-sm text-white transition active:scale-[0.97] sm:rounded-full"
                    >
                      <Avatar nome={p.membro?.nome ?? "?"} foto={null} tamanho={28} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{p.membro?.nome ?? "—"}</span>
                        <span className="block truncate text-[10px] leading-3">saiu da equipe</span>
                      </span>
                      <X size={16} className="shrink-0" />
                    </button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                {[...membros]
                  .sort((a, b) => Number(podeNoDia(b.dias_disponiveis, aberto)) - Number(podeNoDia(a.dias_disponiveis, aberto)))
                  .map((m) => {
                    const ja = pessoasDoDia(aberto).find((p) => p.membro_id === m.id && (!musica || daArea(p, "louvor")));
                    const pode = podeNoDia(m.dias_disponiveis, aberto);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={Boolean(ja)}
                        onClick={() => (ja ? tirar(ja.id) : escalar(aberto, m.id))}
                        className={`flex min-h-11 items-center gap-2 rounded-xl border py-1.5 pr-2.5 pl-1.5 text-left text-sm transition active:scale-[0.97] sm:rounded-full ${
                          ja
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : `border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 ${pode ? "" : "opacity-50"}`
                        }`}
                        title={pode ? undefined : `${m.nome} costuma participar: ${resumoDias(m.dias_disponiveis)}`}
                      >
                        <Avatar nome={m.nome} foto={m.foto_url} tamanho={28} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{m.nome}</span>
                          {!pode && <span className="block truncate text-[10px] leading-3">só {resumoDias(m.dias_disponiveis)}</span>}
                        </span>
                        {ja ? <Check size={16} className="shrink-0" /> : <Plus size={16} className="shrink-0 text-indigo-600" />}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
          {folha && podeEditar && (
            <button type="button" onClick={() => setFolhaPedida(false)} className="botao sticky bottom-0 w-full py-3 text-base">
              <Check size={18} /> Confirmar
            </button>
          )}
        </section>
      )}

      {/* Celular: a equipe vem depois do calendário (e do dia aberto), um por linha. */}
      {podeEditar && <section className="cartao space-y-3 lg:hidden">{equipeECompartilhar("lista")}</section>}
    </div>
  );
}

/** Música: nome de quem canta a mensagem musical; grava ao sair do campo ou com Enter. */
function CampoMensagemMusical({ valor, podeEditar, onSalvar }: { valor: string; podeEditar: boolean; onSalvar: (nome: string) => void }) {
  const [texto, setTexto] = useState(valor);
  if (!podeEditar) return <p className="text-sm text-slate-700">{valor || <span className="text-slate-400">Ninguém definido.</span>}</p>;
  return (
    <div className="relative">
      <input
        className={`campo w-full ${texto ? "pr-10" : ""}`}
        value={texto}
        maxLength={120}
        placeholder="Nome de quem vai cantar"
        aria-label="Quem canta a mensagem musical"
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => onSalvar(texto)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          }
        }}
      />
      {texto && (
        <button
          type="button"
          // onMouseDown: tira antes do blur do campo, para não salvar o nome de novo.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setTexto("");
            onSalvar("");
          }}
          aria-label="Tirar quem canta a mensagem musical"
          title="Tirar"
          className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}

/** Sonoplastia: capa do Provai e Vede do sábado, com abrir no YouTube, copiar o link e enviar no WhatsApp. */
function CartaoProvai({ video }: { video: { video_id: string; titulo: string } }) {
  const [copiado, setCopiado] = useState(false);
  const link = linkProvai(video.video_id);
  const botao = "inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50";
  return (
    <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-1.5">
      <a href={link} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- capa servida pelo YouTube */}
        <img src={capaProvai(video.video_id)} alt="" className="aspect-video w-28 shrink-0 rounded-md object-cover" loading="lazy" />
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Provai e Vede</span>
          <span className="line-clamp-2 block text-sm leading-5 font-medium text-slate-900">{video.titulo}</span>
        </span>
      </a>
      <div className="flex gap-1.5">
        <a href={link} target="_blank" rel="noopener noreferrer" className={`${botao} text-red-700`}>
          <ExternalLink size={13} /> Abrir
        </a>
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(link).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000); })}
          className={botao}
        >
          {copiado ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />} {copiado ? "Copiado" : "Copiar link"}
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`Provai e Vede: ${video.titulo}\n${link}`)}`} target="_blank" rel="noopener noreferrer" className={botao}>
          <MessageCircle size={13} /> Enviar
        </a>
      </div>
    </div>
  );
}
