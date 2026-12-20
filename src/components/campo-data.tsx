"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";

const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** yyyy-MM-dd -> "20/12/2026 (domingo)" */
export function dataBR(iso: string, comSemana = true) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [a, m, d] = iso.split("-");
  const dia = SEMANA[new Date(`${iso}T12:00:00Z`).getUTCDay()];
  return `${d}/${m}/${a}${comSemana ? ` (${dia})` : ""}`;
}

/**
 * Campo de data sempre no formato do Brasil (dd/mm/aaaa), mesmo com o celular
 * em outro idioma: o texto é nosso e, por cima, fica o seletor nativo invisível
 * (tocar abre o calendário do aparelho). O valor enviado continua yyyy-MM-dd.
 */
export function CampoData({
  name,
  id,
  defaultValue = "",
  required,
  placeholder = "dd/mm/aaaa",
  className = "campo",
  semIcone = false,
  aoMudar,
}: {
  name: string;
  id?: string;
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  className?: string;
  semIcone?: boolean;
  aoMudar?: (valor: string) => void;
}) {
  const [valor, setValor] = useState(defaultValue);
  return (
    <div className={`relative flex items-center gap-2 ${className}`}>
      {!semIcone && <CalendarDays size={16} className="shrink-0 text-slate-400" />}
      <span className={`min-w-0 flex-1 truncate ${valor ? "" : "text-slate-400"}`}>{valor ? dataBR(valor) : placeholder}</span>
      <input
        id={id}
        name={name}
        type="date"
        required={required}
        value={valor}
        onChange={(e) => {
          setValor(e.target.value);
          aoMudar?.(e.target.value);
        }}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker?.();
          } catch {}
        }}
        aria-label={placeholder === "dd/mm/aaaa" ? "Data" : placeholder}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </div>
  );
}
