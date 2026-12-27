"use client";

import { useEffect, useState } from "react";
import { Check, Download, Share, SquarePlus } from "lucide-react";

type PedidoInstalacao = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
declare global {
  interface Window {
    __pedidoInstalacao?: PedidoInstalacao | null;
  }
}

/**
 * Fica no layout: o navegador avisa que o app pode ser instalado logo que a
 * página abre, antes de a pessoa chegar em "Minha conta". Guarda o aviso.
 */
export function CapturaInstalacao() {
  useEffect(() => {
    const guardar = (e: Event) => {
      e.preventDefault();
      window.__pedidoInstalacao = e as PedidoInstalacao;
      window.dispatchEvent(new Event("7lider-instalavel"));
    };
    const instalado = () => {
      window.__pedidoInstalacao = null;
      window.dispatchEvent(new Event("7lider-instalado"));
    };
    window.addEventListener("beforeinstallprompt", guardar);
    window.addEventListener("appinstalled", instalado);
    // O service worker também conta para o Chrome oferecer a instalação.
    navigator.serviceWorker?.register("/sw.js", { scope: "/" }).catch(() => {});
    return () => {
      window.removeEventListener("beforeinstallprompt", guardar);
      window.removeEventListener("appinstalled", instalado);
    };
  }, []);
  return null;
}

type Situacao = "carregando" | "instalado" | "pronto" | "iphone" | "manual";

/** Botão "Instalar o app" em Minha conta (Android/computador) ou o passo a passo do iPhone. */
export function InstalarApp() {
  const [situacao, setSituacao] = useState<Situacao>("carregando");

  useEffect(() => {
    const avaliar = () => {
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
      if (standalone) return setSituacao("instalado");
      if (window.__pedidoInstalacao) return setSituacao("pronto");
      const ua = navigator.userAgent;
      const iphone = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
      setSituacao(iphone ? "iphone" : "manual");
    };
    avaliar();
    const instalado = () => setSituacao("instalado");
    window.addEventListener("7lider-instalavel", avaliar);
    window.addEventListener("7lider-instalado", instalado);
    return () => {
      window.removeEventListener("7lider-instalavel", avaliar);
      window.removeEventListener("7lider-instalado", instalado);
    };
  }, []);

  if (situacao === "carregando") return null;

  return (
    <section className="cartao space-y-2">
      <div className="flex items-center gap-2">
        <Download size={18} className="text-indigo-700" />
        <h2 className="font-semibold">App no celular</h2>
      </div>

      {situacao === "instalado" && (
        <p className="flex items-center gap-1.5 text-sm text-emerald-700">
          <Check size={16} /> O 7Líder já está instalado neste aparelho.
        </p>
      )}

      {situacao === "pronto" && (
        <>
          <p className="text-sm text-slate-600">Coloque o 7Líder na tela inicial, com ícone próprio, como um aplicativo.</p>
          <button
            type="button"
            className="botao inline-flex items-center gap-1.5"
            onClick={async () => {
              const pedido = window.__pedidoInstalacao;
              if (!pedido) return setSituacao("manual");
              await pedido.prompt();
              const { outcome } = await pedido.userChoice;
              window.__pedidoInstalacao = null;
              setSituacao(outcome === "accepted" ? "instalado" : "manual");
            }}
          >
            <Download size={16} /> Instalar o app
          </button>
        </>
      )}

      {situacao === "iphone" && (
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li>Abra o 7Líder no <b>Safari</b>.</li>
          <li>
            Toque em <Share size={14} className="inline align-text-bottom" /> <b>Compartilhar</b>, na barra de baixo.
          </li>
          <li>
            Escolha <SquarePlus size={14} className="inline align-text-bottom" /> <b>Adicionar à Tela de Início</b> e toque em{" "}
            <b>Adicionar</b>.
          </li>
        </ol>
      )}

      {situacao === "manual" && (
        <p className="text-sm text-slate-600">
          No Android, abra o 7Líder no <b>Chrome</b>, toque nos três pontinhos <b>⋮</b> e escolha <b>Instalar app</b> (ou{" "}
          <b>Adicionar à tela inicial</b>).
        </p>
      )}
    </section>
  );
}
