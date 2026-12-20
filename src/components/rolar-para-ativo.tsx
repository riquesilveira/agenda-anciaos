"use client";

import { useEffect } from "react";

/** Rola a fileira de abas até a aba aberta (aria-current="page"), para ela não ficar escondida. */
export function RolarParaAtivo({ seletor }: { seletor: string }) {
  useEffect(() => {
    const aba = document.querySelector<HTMLElement>(`${seletor} [aria-current="page"]`);
    const trilho = aba?.parentElement;
    if (!aba || !trilho) return;
    const a = aba.getBoundingClientRect();
    const t = trilho.getBoundingClientRect();
    trilho.scrollLeft += a.left - t.left - (t.width - a.width) / 2;
  }, [seletor]);
  return null;
}
