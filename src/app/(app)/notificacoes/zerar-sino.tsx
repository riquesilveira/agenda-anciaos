"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** A caixa acabou de marcar tudo como lido: recarrega o topo para o número do sininho sumir. */
export function ZerarSino() {
  const router = useRouter();
  useEffect(() => {
    router.refresh();
  }, [router]);
  return null;
}
