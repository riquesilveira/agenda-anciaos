"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Users, X } from "lucide-react";
import { CORES_RODIZIO, corDoRodizio, proximasSemanas } from "@/lib/rodizio";
import type { RodizioSemana } from "@/lib/tipos";
import { salvarRodizio } from "../acoes";

type Item = { chave: number; nome: string; perfil_id: string; cor: string };

const curta = (data: string) => `${Number(data.slice(8))}/${data.slice(5, 7)}`;

/**
 * Cartão "Ancião da semana" na escala de pregação: quem está nesta semana, as
 * próximas e, para anciãos/pastor, a edição do rodízio (ordem e início).
 * A semana vai de sábado a sexta: cultos de sábado, domingo e quarta.
 */
export function RodizioSemanaCartao({
  rodizio,
  hoje,
  podeEditar,
  ancionato,
}: {
  rodizio: RodizioSemana | null;
  hoje: string;
  podeEditar: boolean;
  ancionato: { id: string; nome: string }[];
}) {
  const [editando, setEditando] = useState(false);
  const [itens, setItens] = useState<Item[]>(() =>
    (rodizio?.anciaos ?? []).map((a, i) => ({ chave: i, nome: a.nome, perfil_id: a.perfil_id ?? "", cor: a.cor ?? "" })),
  );
  const [erro, setErro] = useState("");
  const [salvando, iniciar] = useTransition();

  const atual = proximasSemanas(rodizio, hoje, 1)[0];
  const mover = (i: number, passo: number) =>
    setItens((l) => {
      const n = [...l];
      [n[i], n[i + passo]] = [n[i + passo], n[i]];
      return n;
    });

  // Quem não edita vê o rodízio pelas cores do calendário e pela legenda.
  if (!podeEditar) return null;

  return (
    <section className="cartao space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="rounded-lg bg-indigo-100 p-2 text-indigo-700">
            <Users size={18} />
          </span>
          <div>
            <h2 className="font-semibold">Rodízio do ancião da semana</h2>
            <p className="text-xs text-slate-500">De sábado a sexta: cultos de sábado, domingo e quarta.</p>
          </div>
        </div>
        {podeEditar && !editando && (
          <button
            type="button"
            onClick={() => setEditando(true)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
          >
            <Pencil size={13} /> {rodizio ? "Editar" : "Montar rodízio"}
          </button>
        )}
      </div>

      {!editando && rodizio && (
        <p className="text-sm text-slate-600">
          {rodizio.anciaos.map((a) => a.nome).join(" → ")} → …
          <span className="block text-xs text-slate-500">
            Começou no sábado {curta(rodizio.inicio)}/{rodizio.inicio.slice(0, 4)}. As cores do calendário mostram de quem é
            cada semana.
          </span>
        </p>
      )}
      {!editando && !rodizio && <p className="text-sm text-slate-500">Ainda não há rodízio. Toque em “Montar rodízio”.</p>}

      {editando && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const dados = new FormData(e.currentTarget);
            setErro("");
            iniciar(async () => {
              const r = await salvarRodizio(dados);
              if (r.erro) setErro(r.erro);
              else setEditando(false);
            });
          }}
        >
          <div>
            <label className="rotulo" htmlFor="inicio_rodizio">
              Primeiro da lista começa no sábado
            </label>
            <input
              id="inicio_rodizio"
              name="inicio"
              type="date"
              required
              className="campo"
              defaultValue={rodizio?.inicio ?? atual?.sabado ?? hoje}
            />
            <p className="mt-1 text-xs text-slate-500">Se escolher outro dia, vale o sábado daquela semana.</p>
          </div>

          <div className="space-y-2">
            <span className="rotulo">Ordem do rodízio</span>
            {itens.map((item, i) => (
              <div key={item.chave} className="rounded-xl bg-slate-50 p-2 ring-1 ring-slate-200">
                <div className="flex items-center gap-1.5">
                  <span className="w-5 shrink-0 text-center text-xs font-semibold text-slate-400">{i + 1}</span>
                  <input
                    name="nome"
                    className="campo min-w-0 flex-1"
                    placeholder="Nome"
                    defaultValue={item.nome}
                    onChange={(e) => setItens((l) => l.map((x) => (x.chave === item.chave ? { ...x, nome: e.target.value } : x)))}
                  />
                  <button
                    type="button"
                    disabled={i === 0}
                    onClick={() => mover(i, -1)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                    aria-label="Subir"
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={i === itens.length - 1}
                    onClick={() => mover(i, 1)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                    aria-label="Descer"
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setItens((l) => l.filter((x) => x.chave !== item.chave))}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    aria-label="Tirar do rodízio"
                  >
                    <X size={15} />
                  </button>
                </div>
                <div className="mt-1.5 ml-6.5 flex gap-1.5">
                  <select
                    name="perfil_id"
                    className="campo min-w-0 flex-1 text-sm"
                    aria-label="Conta no 7Líder"
                    defaultValue={item.perfil_id}
                    onChange={(e) => setItens((l) => l.map((x) => (x.chave === item.chave ? { ...x, perfil_id: e.target.value } : x)))}
                  >
                    <option value="">Sem conta no 7Líder</option>
                    {ancionato.map((a) => (
                      <option key={a.id} value={a.id}>
                        Conta: {a.nome}
                      </option>
                    ))}
                  </select>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className={`h-4 w-4 rounded ${corDoRodizio(item, i).ponto}`} aria-hidden />
                    <select
                      name="cor"
                      className="campo w-28 text-sm"
                      aria-label="Cor no calendário"
                      value={item.cor}
                      onChange={(e) => setItens((l) => l.map((x) => (x.chave === item.chave ? { ...x, cor: e.target.value } : x)))}
                    >
                      <option value="">Cor…</option>
                      {(Object.keys(CORES_RODIZIO) as (keyof typeof CORES_RODIZIO)[]).map((c) => (
                        <option key={c} value={c}>
                          {CORES_RODIZIO[c].rotulo}
                        </option>
                      ))}
                    </select>
                  </span>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setItens((l) => [...l, { chave: Date.now(), nome: "", perfil_id: "", cor: "" }])}
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline"
            >
              <Plus size={15} /> Adicionar ancião
            </button>
            <p className="text-xs text-slate-500">
              “Conta” liga o nome à conta da pessoa no 7Líder: quem tem conta recebe a notificação “Feliz semana” na sexta, ao
              pôr do sol.
            </p>
          </div>

          {erro && <p className="text-sm text-red-600">{erro}</p>}
          <div className="flex gap-2">
            <button className="botao" disabled={salvando}>
              {salvando ? "Salvando…" : "Salvar rodízio"}
            </button>
            <button type="button" className="botao-secundario" onClick={() => setEditando(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
