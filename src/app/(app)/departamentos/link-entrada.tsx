"use client";

import { useState } from "react";
import { Check, Copy, Link2, MessageCircle } from "lucide-react";
import { linkWhatsapp } from "@/lib/resumo";

type Para = "lideres" | "equipe";

const TEXTOS: Record<Para, { aba: string; titulo: string; ajuda: string; mensagem: (link: string) => string }> = {
  lideres: {
    aba: "Líderes",
    titulo: "Link de entrada para líderes",
    ajuda:
      "Só para os líderes (não mande no grupo da igreja). Cada um cria o próprio acesso e escolhe o departamento; vocês recebem um aviso e podem remover quem não for líder.",
    mensagem: (link) =>
      `Líderes: para acessar a agenda da igreja no 7Líder e montar as escalas do seu departamento, crie seu acesso por este link: ${link}`,
  },
  equipe: {
    aba: "Equipes",
    titulo: "Link de entrada para as equipes",
    ajuda:
      "Para os associados (música, recepção, sonoplastia…). Eles criam uma conta só para ver a agenda e as escalas; não conseguem alterar nada.",
    mensagem: (link) =>
      `Para ver a agenda da igreja e as escalas no 7Líder, crie seu acesso por este link: ${link}`,
  },
};

/** Links para líderes e associados entrarem sozinhos (compartilhar no WhatsApp). */
export function LinkEntrada({ link }: { link: string }) {
  const [para, setPara] = useState<Para>("lideres");
  const [copiado, setCopiado] = useState(false);
  const t = TEXTOS[para];
  // Link normal = membro (só vê); o dos líderes leva ?como=lider.
  const url = para === "lideres" ? `${link}&como=lider` : link;
  return (
    <section className="cartao space-y-3 border-indigo-200 bg-indigo-50/40">
      <div className="flex items-start gap-3">
        <span className="rounded-lg bg-indigo-100 p-2 text-indigo-700">
          <Link2 size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{t.titulo}</h2>
            <div className="flex rounded-lg bg-white p-0.5 text-xs ring-1 ring-slate-200">
              {(Object.keys(TEXTOS) as Para[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPara(p)}
                  className={`rounded-md px-2.5 py-1 font-medium ${
                    para === p ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {TEXTOS[p].aba}
                </button>
              ))}
            </div>
          </div>
          <p className="text-sm text-slate-600">{t.ajuda}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <a
          href={linkWhatsapp(null, t.mensagem(url))}
          target="_blank"
          rel="noopener noreferrer"
          className="botao bg-emerald-600 hover:bg-emerald-700"
        >
          <MessageCircle size={16} /> Enviar no WhatsApp
        </a>
        <button
          type="button"
          className="botao-secundario"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopiado(true);
              setTimeout(() => setCopiado(false), 2000);
            } catch {
              window.prompt("Copie o link:", url);
            }
          }}
        >
          {copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? "Copiado!" : "Copiar link"}
        </button>
      </div>
    </section>
  );
}
