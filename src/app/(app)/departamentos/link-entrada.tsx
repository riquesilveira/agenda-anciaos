"use client";

import { useState } from "react";
import { Check, Copy, Link2, MessageCircle } from "lucide-react";
import { linkWhatsapp } from "@/lib/resumo";

/**
 * Link único de entrada da igreja: cada pessoa escolhe no cadastro se é líder
 * (escolhe o ministério; o ancionato é avisado) ou participante (só vê).
 */
export function LinkEntrada({ link }: { link: string }) {
  const [copiado, setCopiado] = useState(false);
  const mensagem =
    `Para acessar a agenda e as escalas da igreja no 7Líder, crie seu acesso por este link. ` +
    `Líderes escolhem “Sou líder”; quem faz parte de uma equipe escolhe “Sou participante”: ${link}`;
  return (
    <section className="cartao space-y-3 border-indigo-200 bg-indigo-50/40">
      <div className="flex items-start gap-3">
        <span className="rounded-lg bg-indigo-100 p-2 text-indigo-700">
          <Link2 size={18} />
        </span>
        <div>
          <h2 className="font-semibold">Link de entrada da igreja</h2>
          <p className="text-sm text-slate-600">
            Um link só para todos. No cadastro, cada pessoa escolhe se é <b>líder</b> (escolhe o ministério; vocês recebem um
            aviso e podem remover) ou <b>participante</b> (só vê a agenda e as escalas).
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={linkWhatsapp(null, mensagem)} target="_blank" rel="noopener noreferrer" className="botao bg-emerald-600 hover:bg-emerald-700">
          <MessageCircle size={16} /> Enviar no WhatsApp
        </a>
        <button
          type="button"
          className="botao-secundario"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopiado(true);
              setTimeout(() => setCopiado(false), 2000);
            } catch {
              window.prompt("Copie o link:", link);
            }
          }}
        >
          {copiado ? <Check size={16} /> : <Copy size={16} />} {copiado ? "Copiado!" : "Copiar link"}
        </button>
      </div>
    </section>
  );
}
