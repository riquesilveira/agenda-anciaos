import { redirect } from "next/navigation";
import { Voltar } from "@/components/voltar";
import { listarDepartamentos } from "@/lib/consultas";
import { DIAS_PROGRAMA, modeloPadrao, type DiaPrograma, type EtapaCulto } from "@/lib/culto";
import { podeEditarCulto } from "@/lib/permissoes";
import { listarPerfis } from "@/lib/consultas";
import { QuemEdita } from "./quem-edita";
import { exigirPerfil } from "@/lib/sessao";
import { EditorCulto } from "./editor-culto";

export const dynamic = "force-dynamic";

/** Editor do programa do culto (anciãos/pastor). */
export default async function ModeloCulto({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const { dia: diaParam } = await searchParams;
  const dia: DiaPrograma = DIAS_PROGRAMA.some((d) => d.dia === diaParam) ? (diaParam as DiaPrograma) : "sabado";
  const { supabase, perfil } = await exigirPerfil();
  if (!podeEditarCulto(perfil)) redirect("/culto");
  const [departamentos, { data }, perfis] = await Promise.all([
    listarDepartamentos(supabase),
    supabase.from("culto_modelos").select("itens").maybeSingle<{ itens: EtapaCulto[] }>(),
    perfil.master ? listarPerfis(supabase) : Promise.resolve([]),
  ]);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Voltar href="/culto" rotulo="Voltar ao culto" />
      <div>
        <h1 className="text-lg font-semibold">Programa do culto</h1>
        <p className="text-sm text-slate-500">
          Cada igreja tem o seu: o que você salvar aqui vale só para a sua igreja. Escolha o dia, ajuste horários, ordem e nomes,
          ou use “Colar programa” para montar tudo de uma vez. Em cada etapa, escolha de qual escala vêm as pessoas.
        </p>
      </div>
      <EditorCulto
        // Sem programa salvo: o sábado começa no padrão; quarta e domingo, vazios (o app monta pelas escalas do dia).
        inicial={data?.itens?.length ? data.itens : modeloPadrao(departamentos)}
        padraoSabado={modeloPadrao(departamentos)}
        diaInicial={dia}
        departamentos={departamentos.map((d) => ({ id: d.id, nome: d.nome }))}
      />
      {perfil.master && (
        <QuemEdita
          pessoas={perfis
            .filter((p) => p.igreja_id === perfil.igreja_id && !p.master)
            .map((p) => ({ id: p.id, nome: p.nome, papel: p.papel, edita: Boolean(p.edita_culto) }))}
        />
      )}
    </div>
  );
}
