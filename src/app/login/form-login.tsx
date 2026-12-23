"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BotaoGoogle } from "@/components/botao-google";
import { CampoSenha } from "@/components/campo-senha";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { pedirNovaSenha } from "./acoes";

const ERROS: Record<string, string> = {
  "sem-perfil": "Seu usuário ainda não foi vinculado a uma igreja. Fale com o administrador.",
  "sem-acesso": "Esta conta Google ainda não tem acesso. Peça ao seu líder ou ancião o link de entrada da sua igreja.",
  google: "Não foi possível entrar com o Google. Tente de novo.",
};

export function FormLogin({ google }: { google: boolean }) {
  const params = useSearchParams();
  const [erro, setErro] = useState(ERROS[params.get("erro") ?? ""] ?? "");
  const [carregando, setCarregando] = useState(false);
  const [esqueci, setEsqueci] = useState(false);
  const [enviado, setEnviado] = useState("");

  // Link de "senha nova" que caiu no login (o Supabase manda para cá se o endereço de volta não for aceito).
  useEffect(() => {
    if (window.location.hash.includes("type=recovery") && window.location.hash.includes("access_token")) {
      window.location.replace(`/definir-senha?type=recovery${window.location.hash}`);
    }
  }, []);

  async function pedirLink(form: FormData) {
    setCarregando(true);
    setErro("");
    const email = String(form.get("email")).trim();
    const r = await pedirNovaSenha(email);
    setCarregando(false);
    if (r.erro) return setErro(r.erro);
    setEnviado(email);
  }

  if (esqueci) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          pedirLink(new FormData(e.currentTarget));
        }}
        className="cartao w-full max-w-sm space-y-4 p-6"
      >
        <div className="space-y-1">
          <h1 className="text-xl font-semibold">Esqueci minha senha</h1>
          <p className="text-sm text-slate-500">Digite o e-mail da sua conta. Vamos mandar um link para você criar uma senha nova.</p>
        </div>
        {enviado ? (
          <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            Se <b>{enviado}</b> tiver conta no 7Líder, o link chega em alguns minutos. Confira também a caixa de spam.
          </p>
        ) : (
          <>
            <div>
              <label className="rotulo" htmlFor="email-recuperar">E-mail</label>
              <input className="campo" id="email-recuperar" name="email" type="email" autoComplete="username" inputMode="email" required />
            </div>
            {erro && <p className="text-sm text-red-600">{erro}</p>}
            <button className="botao w-full" disabled={carregando}>{carregando ? "Enviando…" : "Enviar link"}</button>
          </>
        )}
        <button
          type="button"
          className="w-full text-center text-sm text-indigo-700 hover:underline"
          onClick={() => {
            setEsqueci(false);
            setEnviado("");
            setErro("");
          }}
        >
          Voltar para o login
        </button>
      </form>
    );
  }

  async function entrar(form: FormData) {
    setCarregando(true);
    setErro("");
    const email = String(form.get("email")).trim();
    const senha = String(form.get("senha"));
    const { error } = await supabaseNavegador().auth.signInWithPassword({ email, password: senha });
    if (error) {
      setCarregando(false);
      return setErro("E-mail ou senha incorretos.");
    }
    // Pede ao navegador para salvar a senha (Chrome/Edge/Android). Onde não
    // existir, a navegação completa abaixo deixa o Safari/Firefox perceberem
    // o login e oferecerem "Salvar senha".
    try {
      const Credencial = (window as unknown as { PasswordCredential?: new (d: { id: string; password: string }) => Credential })
        .PasswordCredential;
      if (Credencial && navigator.credentials) await navigator.credentials.store(new Credencial({ id: email, password: senha }));
    } catch {
      // usuário recusou ou navegador não suporta: segue o login normalmente
    }
    window.location.assign("/");
  }

  return (
    <form
      // onSubmit (e não action=) para o React não limpar o e-mail após senha errada
      onSubmit={(e) => {
        e.preventDefault();
        entrar(new FormData(e.currentTarget));
      }}
      className="cartao w-full max-w-sm space-y-4 p-6"
    >
      <div className="flex flex-col items-center gap-2 pb-2 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icones/icone-192.png" alt="" width={64} height={64} className="h-16 w-16 rounded-2xl shadow-sm" />
        <h1 className="text-xl font-bold"><span className="text-indigo-700">7</span>Líder</h1>
        <p className="text-sm text-slate-500">Entre com seu e-mail e senha.</p>
      </div>
      {google && (
        <>
          <BotaoGoogle />
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" /> ou <span className="h-px flex-1 bg-slate-200" />
          </div>
        </>
      )}
      <div>
        <label className="rotulo" htmlFor="email">E-mail</label>
        <input className="campo" id="email" name="email" type="email" autoComplete="username" inputMode="email" required />
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <label className="rotulo" htmlFor="senha">Senha</label>
          <button
            type="button"
            className="text-xs font-medium text-indigo-700 hover:underline"
            onClick={() => {
              setErro("");
              setEsqueci(true);
            }}
          >
            Esqueci minha senha
          </button>
        </div>
        <CampoSenha id="senha" name="senha" autoComplete="current-password" />
      </div>
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <button className="botao w-full" disabled={carregando}>{carregando ? "Entrando…" : "Entrar"}</button>
      <p className="text-center text-sm text-slate-500">
        É líder e ainda não tem acesso?{" "}
        <Link href="/entrar" className="font-medium text-indigo-700 hover:underline">
          Criar meu acesso
        </Link>
      </p>
    </form>
  );
}
