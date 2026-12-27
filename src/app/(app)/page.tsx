import { addMonths, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { NovoEventoRapido } from "@/components/novo-evento-rapido";
import { listarDepartamentos, listarProgramacoes, escalasVisiveis } from "@/lib/consultas";
import Link from "next/link";
import { ListaCompromissos } from "@/components/lista-compromissos";
import { meusCompromissos } from "@/lib/minha-escala";
import { hojeISO, mesPermitido, somarDias } from "@/lib/datas";
import { departamentosParaCriar, ehLideranca } from "@/lib/permissoes";
import { exigirPerfil } from "@/lib/sessao";
import { ORIGENS, type Origem } from "@/lib/tipos";
import { CalendarioInterativo } from "./calendario-interativo";

export default async function PaginaCalendario({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; dep?: string; origem?: string; dia?: string }>;
}) {
  const params = await searchParams;
  const { supabase, perfil } = await exigirPerfil();
  const hoje = hojeISO();
  const mes = mesPermitido(/^\d{4}-\d{2}$/.test(params.mes ?? "") ? params.mes! : hoje.slice(0, 7));
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(params.dia ?? "") ? params.dia! : null;
  const origem = (Object.keys(ORIGENS) as Origem[]).includes(params.origem as Origem) ? (params.origem as Origem) : null;

  // Já manda o mês anterior e o próximo: trocar de mês fica instantâneo.
  const base = parseISO(`${mes}-01`);
  const meses = [-1, 0, 1].map((n) => format(addMonths(base, n), "yyyy-MM"));
  const de = format(startOfWeek(startOfMonth(addMonths(base, -1))), "yyyy-MM-dd");
  const ate = format(endOfWeek(endOfMonth(addMonths(base, 1))), "yyyy-MM-dd");

  const hojeData = hojeISO();
  const [departamentos, programacoes, visiveis, proximos] = await Promise.all([
    listarDepartamentos(supabase),
    listarProgramacoes(supabase, de, ate),
    escalasVisiveis(supabase, perfil),
    meusCompromissos(supabase, perfil, hojeData, somarDias(hojeData, 14)),
  ]);

  // "meus": departamentos que a pessoa acompanha (ancião responsável) ou lidera.
  // Membro: os ministérios em que serve.
  // Participante: os ministérios que acompanha; líder: os que lidera; ancião: os de que é responsável.
  const meusDeps =
    perfil.papel === "membro"
      ? [...(visiveis ?? [])]
      : departamentos.filter((d) => d.anciao_id === perfil.id || d.lideres?.some((l) => l.perfil_id === perfil.id)).map((d) => d.id);
  const podeCriarEm = departamentosParaCriar(perfil, departamentos);
  const soLocal = perfil.papel === "lider";
  // membro (associado com conta) só vê; não cria nada.
  const podeCriar = perfil.papel !== "membro" && (!soLocal || podeCriarEm.length > 0);

  return (
    <div className="space-y-5">
      {proximos.length > 0 && (
        <section className="space-y-2 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Suas próximas escalas</h2>
            <Link href="/minha-escala" className="text-xs font-medium text-indigo-700 hover:underline">
              Ver todas →
            </Link>
          </div>
          <ListaCompromissos itens={proximos.slice(0, 3)} hoje={hojeData} />
        </section>
      )}
      {podeCriar && <NovoEventoRapido departamentos={podeCriarEm} soLocal={soLocal} />}
      <CalendarioInterativo
        inicial={{ mes, dia, origem, dep: params.dep ?? "" }}
        mesesCarregados={meses}
        programacoesIniciais={programacoes}
        departamentos={departamentos}
        meusDeps={meusDeps}
        rotuloMeus={perfil.papel === "membro" ? "Meus ministérios" : "Meus departamentos"}
        hoje={hoje}
        podeCriar={podeCriar}
        lideranca={ehLideranca(perfil)}
        igrejaId={perfil.igreja_id}
      />
    </div>
  );
}
