import { redirect } from "next/navigation";
import { PRIMEIRO_SABADO } from "@/lib/culto";
import { hojeISO, somarDias } from "@/lib/datas";

/** Aba Culto: abre o culto do próximo sábado (ou de hoje, se for sábado). */
export default function Culto() {
  const hoje = hojeISO();
  const dow = new Date(`${hoje}T12:00:00Z`).getUTCDay();
  const sabado = somarDias(hoje, (6 - dow + 7) % 7);
  redirect(`/culto/${sabado < PRIMEIRO_SABADO ? PRIMEIRO_SABADO : sabado}`);
}
