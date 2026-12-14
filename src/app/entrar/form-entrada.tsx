"use client";

import { useState } from "react";
import { ChevronRight, Crown, Users, X } from "lucide-react";
import { BotaoGoogle } from "@/components/botao-google";
import { CampoSenha } from "@/components/campo-senha";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { completarEntradaGoogle, entrarPeloLink } from "./acoes";
import { MAX_LIDERES } from "@/lib/permissoes";
import type { IgrejaParaEntrada } from "./dados";

export function FormEntrada({
  igrejas,
  igrejaInicial,
  tipoInicial = null,
  google,
  contaGoogle,
}: {
  igrejas: IgrejaParaEntrada[];
  igrejaInicial?: string | null;
  /** Pré-seleção vinda do link (?como=lider ou ?como=membro); sem ela, a pessoa escolhe. */
  tipoInicial?: "lider" | "membro" | null;
  /** Mostrar "Continuar com Google" (quando está ligado no Supabase). */
  google: boolean;
  /** Já voltou do Google: falta só igreja, nome e departamento. */
  contaGoogle?: { nome: string; email: string } | null;
}) {
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [igrejaId, setIgrejaId] = useState(
    igrejaInicial && igrejas.some((i) => i.id === igrejaInicial)
      ? igrejaInicial
      : igrejas.length === 1
        ? igrejas[0].id
        : "",
  );
  // Departamentos a mais (além do primeiro), cada um com um "X" para tirar.
  const [extras, setExtras] = useState<number[]>([]);
  // Participante: ministérios a mais (além do primeiro), cada um com um "X".
  const [extrasMin, setExtrasMin] = useState<number[]>([]);
  const [papel, setPapel] = useState<"lider" | "anciao">("lider");
  // Um link só: a pessoa escolhe se lidera um ministério ou só participa.
  const [tipo, setTipo] = useState<"lider" | "membro" | null>(tipoInicial);
  const membro = tipo === "membro";
  // Depois de entrar: líder vai para as escalas; ancião e membro, para a agenda.
  const destino = membro || papel === "anciao" ? "/" : "/escalas";
  const departamentos =
    igrejas.find((i) => i.id === igrejaId)?.departamentos ?? [];
  // "Ancionato" funciona como um departamento: escolhê-lo pede acesso de ancião.
  // Departamento com 2 líderes fica indisponível.
  const opcoes = [
    {
      id: "__ancionato",
      nome: "Ancionato (sou ancião)",
      lideres: 0,
      ancionato: true,
    },
    ...departamentos.map((d) => ({ ...d, ancionato: false })),
  ].map((d) => {
    const cheio = !d.ancionato && d.lideres >= MAX_LIDERES;
    return (
      <option key={d.id} value={d.id} disabled={cheio}>
        {d.nome}
        {/* Só avisa quando já não dá para escolher (2 líderes). */}
        {cheio ? " (já tem 2 líderes)" : ""}
      </option>
    );
  });

  // Etapa 1: escolher o tipo de cadastro. Etapa 2: o formulário.
  if (!tipo)
    return (
      <div className="cartao space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Como você vai usar o 7Líder?
          </h2>
          <p className="text-sm text-slate-500">
            Escolha uma opção para continuar.
          </p>
        </div>
        <div className="grid gap-3">
          {(
            [
              [
                "lider",
                "Sou líder",
                "Lidero um ministério ou sou ancião",
                Crown,
              ],
              [
                "membro",
                "Sou participante",
                "Quero ver a agenda e as escalas",
                Users,
              ],
            ] as const
          ).map(([valor, titulo, sub, Icone]) => (
            <button
              key={valor}
              type="button"
              onClick={() => setTipo(valor)}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-400 hover:bg-indigo-50/50"
            >
              <span className="rounded-xl bg-indigo-100 p-2.5 text-indigo-700">
                <Icone size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-slate-900">
                  {titulo}
                </span>
                <span className="block text-sm text-slate-500">{sub}</span>
              </span>
              <ChevronRight size={18} className="text-slate-400" />
            </button>
          ))}
        </div>
      </div>
    );

  return (
    <form
      // onSubmit (e não action=) para o React não limpar os campos se der erro
      onSubmit={async (e) => {
        e.preventDefault();
        if (!tipo) return setErro("Escolha se você é líder ou participante.");
        const dados = new FormData(e.currentTarget);
        setEnviando(true);
        setErro("");
        const r = contaGoogle
          ? await completarEntradaGoogle(dados)
          : await entrarPeloLink(dados);
        if (!r.ok) {
          setEnviando(false);
          return setErro(r.erro ?? "Não foi possível entrar.");
        }
        if (contaGoogle) return window.location.assign(destino);
        const { error } = await supabaseNavegador().auth.signInWithPassword({
          email: String(dados.get("email")).trim().toLowerCase(),
          password: String(dados.get("senha")),
        });
        if (error) {
          setEnviando(false);
          return setErro("Conta criada! Agora entre pela tela de login.");
        }
        window.location.assign(destino);
      }}
      onChange={(e) => {
        const selecoes = [
          ...e.currentTarget.querySelectorAll<HTMLSelectElement>(
            'select[name="departamento_id"]',
          ),
        ];
        setPapel(
          selecoes.some((x) => x.value === "__ancionato") ? "anciao" : "lider",
        );
      }}
      className="cartao space-y-4"
    >
      {contaGoogle ? (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Entrando com o Google como <b>{contaGoogle.email}</b>. Falta só isto:
        </p>
      ) : (
        google && (
          <>
            <BotaoGoogle
              proximo={`/entrar?${new URLSearchParams({ ...(tipo ? { como: tipo } : {}), ...(igrejaId ? { igreja: igrejaId } : {}) })}`}
            />
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-200" /> ou preencha{" "}
              <span className="h-px flex-1 bg-slate-200" />
            </div>
          </>
        )
      )}

      <input type="hidden" name="tipo" value={tipo ?? ""} />
      <div className="flex items-center justify-between gap-3 rounded-xl bg-indigo-50 px-3 py-2">
        <span className="flex items-center gap-2 text-sm font-semibold text-indigo-900">
          {tipo === "lider" ? <Crown size={16} /> : <Users size={16} />}
          {tipo === "lider" ? "Cadastro de líder" : "Cadastro de participante"}
        </span>
        <button
          type="button"
          onClick={() => {
            setTipo(null);
            setErro("");
          }}
          className="text-xs font-medium text-indigo-700 hover:underline"
        >
          Trocar
        </button>
      </div>

      <div>
        <label className="rotulo" htmlFor="nome">
          Seu nome
        </label>
        <input
          className="campo"
          id="nome"
          name="nome"
          required
          autoComplete="name"
          placeholder="Ex: Roberto Silva"
          defaultValue={contaGoogle?.nome}
        />
      </div>

      <div>
        <label className="rotulo" htmlFor="igreja_id">
          Sua igreja
        </label>
        <select
          id="igreja_id"
          name="igreja_id"
          required
          value={igrejaId}
          onChange={(e) => {
            setIgrejaId(e.target.value);
            setExtras([]);
            setExtrasMin([]);
          }}
          className="campo"
        >
          <option value="" disabled>
            Escolha a igreja
          </option>
          {igrejas.map((i) => (
            <option key={i.id} value={i.id}>
              {i.nome}
            </option>
          ))}
        </select>
      </div>

      {tipo === "lider" && (
        <div>
          <label className="rotulo" htmlFor="departamento_0">
            Qual departamento você lidera?
          </label>
          <div className="space-y-2">
            <select
              key={igrejaId}
              id="departamento_0"
              name="departamento_id"
              required
              disabled={!igrejaId}
              defaultValue=""
              className="campo"
            >
              <option value="" disabled>
                {igrejaId
                  ? "Escolha o departamento"
                  : "Escolha primeiro a igreja"}
              </option>
              {opcoes}
            </select>
            {extras.map((chave) => (
              <div
                key={`${igrejaId}-${chave}`}
                className="flex items-center gap-2"
              >
                <select
                  name="departamento_id"
                  defaultValue=""
                  className="campo"
                  aria-label="Outro departamento"
                >
                  <option value="">Outro departamento</option>
                  {opcoes}
                </select>
                <button
                  type="button"
                  onClick={() => setExtras((l) => l.filter((x) => x !== chave))}
                  className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  aria-label="Remover este departamento"
                  title="Remover"
                >
                  <X size={18} />
                </button>
              </div>
            ))}
          </div>
          {papel === "anciao" && (
            <p className="mt-1.5 text-xs text-slate-500">
              Se a igreja já tem ancião ou pastor no sistema, um deles aprova o
              seu acesso de ancião. Até lá, você entra com acesso de líder.
            </p>
          )}
          {igrejaId && extras.length < 3 && (
            <button
              type="button"
              onClick={() => setExtras((l) => [...l, Date.now()])}
              className="mt-1.5 text-sm font-medium text-indigo-700 hover:underline"
            >
              + Lidero outro departamento
            </button>
          )}
        </div>
      )}

      {membro && (
        <div>
          <label className="rotulo" htmlFor="ministerio_0">
            Você quer acompanhar quais ministérios?
          </label>
          <div className="space-y-2">
            <select
              key={igrejaId}
              id="ministerio_0"
              name="ministerio_id"
              required
              disabled={!igrejaId}
              defaultValue=""
              className="campo"
            >
              <option value="" disabled>
                {igrejaId
                  ? "Escolha o ministério"
                  : "Escolha primeiro a igreja"}
              </option>
              {departamentos.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nome}
                </option>
              ))}
            </select>
            {extrasMin.map((chave) => (
              <div
                key={`${igrejaId}-${chave}`}
                className="flex items-center gap-2"
              >
                <select
                  name="ministerio_id"
                  defaultValue=""
                  className="campo"
                  aria-label="Outro ministério"
                >
                  <option value="">Outro ministério</option>
                  {departamentos.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nome}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setExtrasMin((l) => l.filter((x) => x !== chave))
                  }
                  className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  aria-label="Remover este ministério"
                  title="Remover"
                >
                  <X size={18} />
                </button>
              </div>
            ))}
          </div>
          {igrejaId && extrasMin.length < 5 && (
            <button
              type="button"
              onClick={() => setExtrasMin((l) => [...l, Date.now()])}
              className="mt-1.5 text-sm font-medium text-indigo-700 hover:underline"
            >
              + Acompanhar outro ministério
            </button>
          )}
        </div>
      )}

      <div>
        <label className="rotulo" htmlFor="whatsapp">
          WhatsApp
        </label>
        <input
          className="campo"
          id="whatsapp"
          name="whatsapp"
          required
          inputMode="tel"
          autoComplete="tel"
          placeholder="(43) 99999-9999"
        />
      </div>

      {!contaGoogle && (
        <>
          <div>
            <label className="rotulo" htmlFor="email">
              E-mail
            </label>
            <input
              className="campo"
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              autoCapitalize="none"
            />
          </div>
          <div>
            <label className="rotulo" htmlFor="senha">
              Crie uma senha
            </label>
            <CampoSenha id="senha" name="senha" autoComplete="new-password" />
            <p className="mt-1 text-xs text-slate-500">
              Pelo menos 6 caracteres.
            </p>
          </div>
        </>
      )}

      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <button className="botao w-full py-2.5" disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
