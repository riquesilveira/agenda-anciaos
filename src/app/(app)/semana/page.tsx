import Link from "next/link";
import { Clock, MapPin, Mic } from "lucide-react";
import { Voltar } from "@/components/voltar";
import { listarEscala, listarProgramacoes, obterRodizio } from "@/lib/consultas";
import { anciaoDaSemana, sabadoDaSemana } from "@/lib/rodizio";
import { dataLonga, fimDe, hojeISO, horaCurta, maiuscula, somarDias } from "@/lib/datas";
import { nomeDoCulto } from "@/lib/pregacao";
import { exigirPerfil } from "@/lib/sessao";
import { ORIGENS } from "@/lib/tipos";

/** Semana do ancião (sábado a sexta): pregadores e programações. Aberta pela notificação de "Feliz semana". */
export default async function Semana({ searchParams }: { searchParams: Promise<{ inicio?: string }> }) {
  const { inicio: param } = await searchParams;
  const { supabase, perfil } = await exigirPerfil();
  const hoje = hojeISO();
  // A semana vai de sábado a sexta. Sem data: a semana atual.
  const inicio = sabadoDaSemana(/^\d{4}-\d{2}-\d{2}$/.test(param ?? "") ? param! : hoje);
  const fim = somarDias(inicio, 6);
  const [escala, programacoes, rodizio] = await Promise.all([
    listarEscala(supabase, inicio, fim),
    listarProgramacoes(supabase, inicio, fim),
    obterRodizio(supabase),
  ]);
  // Ancião da semana: o do rodízio; sem rodízio, o responsável pelo culto de sábado.
  const doRodizio = anciaoDaSemana(rodizio, inicio);
  const sabado = escala.find((e) => e.data === inicio && e.culto === "sabado_manha");
  const responsavel = doRodizio
    ? { nome: doRodizio.nome, id: doRodizio.perfil_id ?? null }
    : sabado?.anciao
      ? { nome: sabado.anciao.nome, id: sabado.anciao_id }
      : null;
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(inicio, i));

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Voltar href={`/?mes=${inicio.slice(0, 7)}`} />
      <div className="rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 p-5 text-white shadow-sm">
        <p className="text-sm text-indigo-100">
          Semana de {Number(inicio.slice(8))}/{inicio.slice(5, 7)} a {Number(fim.slice(8))}/{fim.slice(5, 7)}
        </p>
        <h1 className="mt-1 text-2xl font-bold">
          {responsavel
            ? responsavel.id === perfil.id
              ? `Feliz semana, ${perfil.nome.split(" ")[0]}! 🙏`
              : `Semana de ${responsavel.nome}`
            : "Semana"}
        </h1>
        <p className="mt-1 text-sm text-indigo-100">
          {responsavel ? "Ancião da semana: cultos de sábado, domingo e quarta." : "Ainda sem ancião nesta semana."}
        </p>
      </div>

      {dias.map((d) => {
        const pregacoes = escala.filter((e) => e.data === d && e.pregador_nome);
        const doDia = programacoes.filter((p) => p.data <= d && fimDe(p) >= d && (p.data === d || d === inicio));
        if (!pregacoes.length && !doDia.length) return null;
        return (
          <section key={d} className="cartao space-y-2">
            <h2 className={`font-semibold ${d === hoje ? "text-indigo-700" : ""}`}>{maiuscula(dataLonga(d))}</h2>
            {pregacoes.map((e) => (
              <div key={e.id} className="flex items-center gap-2 rounded-xl border-t-2 border-indigo-400 bg-indigo-50 px-3 py-2 text-sm">
                <Mic size={15} className="shrink-0 text-indigo-500" />
                <span className="text-indigo-700">{nomeDoCulto(e, true)}{e.horario ? ` · ${horaCurta(e.horario)}` : ""}:</span>
                <b className="text-indigo-950">{e.pregador_nome}</b>
              </div>
            ))}
            {doDia.map((p) => (
              <Link
                key={p.id}
                href={`/programacoes/${p.id}`}
                className={`block rounded-xl border-l-[3px] px-3 py-2 text-sm ${ORIGENS[p.origem].etiqueta}`}
              >
                <span className="font-semibold">{p.titulo}</span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs opacity-80">
                  {p.hora_inicio && (
                    <span className="inline-flex items-center gap-1">
                      <Clock size={11} /> {horaCurta(p.hora_inicio)}
                    </span>
                  )}
                  {p.local && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={11} /> {p.local}
                    </span>
                  )}
                  {p.departamento && <span>{p.departamento.nome}</span>}
                </span>
              </Link>
            ))}
          </section>
        );
      })}
    </div>
  );
}
