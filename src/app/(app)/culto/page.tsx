import { redirect } from "next/navigation";
import { proximoCulto } from "@/lib/culto";
import { hojeISO } from "@/lib/datas";

/** Aba Culto: abre o culto do próximo sábado (ou de hoje, se for sábado). */
export default function Culto() {
  redirect(`/culto/${proximoCulto(hojeISO())}`);
}
