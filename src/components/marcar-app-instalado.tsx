"use client";

import { useEffect } from "react";
import { supabaseNavegador } from "@/lib/supabase/navegador";

const CHAVE = "7lider-app-marcado";

/**
 * Quando o 7Líder abre pelo ícone (app instalado), avisa o banco uma vez por dia,
 * para o painel master saber quem usa o app instalado.
 */
export function MarcarAppInstalado() {
  useEffect(() => {
    const instalado =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!instalado) return;
    const hoje = new Date().toISOString().slice(0, 10);
    try {
      if (localStorage.getItem(CHAVE) === hoje) return;
    } catch {}
    supabaseNavegador()
      .rpc("registrar_app_instalado")
      .then(({ error }) => {
        if (!error) {
          try {
            localStorage.setItem(CHAVE, hoje);
          } catch {}
        }
      });
  }, []);
  return null;
}
