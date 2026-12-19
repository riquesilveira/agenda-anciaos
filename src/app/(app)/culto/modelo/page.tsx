import { redirect } from "next/navigation";
import { Voltar } from "@/components/voltar";
import { listarDepartamentos } from "@/lib/consultas";
import { modeloPadrao, type EtapaCulto } from "@/lib/culto";
import { ehLideranca } from "@/lib/permissoes";
import { exigirPerfil } from "@/lib/sessao";
import { EditorCulto } from "./editor-culto";

export const dynamic = "force-dynamic";

/** Editor do programa do culto (anciãos/pastor). */
export default async function ModeloCulto() {
  const { supabase, perfil } = await exigirPerfil();
  if (!ehLideranca(perfil)) redirect("/culto");
  const [departamentos, { data }] = await Promise.all([
    listarDepartamentos(supabase),
    supabase.from("culto_modelos").select("itens").maybeSingle<{ itens: EtapaCulto[] }>(),
  ]);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Voltar href="/culto" rotulo="Voltar ao culto" />
      <div>
        <h1 className="text-lg font-semibold">Programa do culto</h1>
        <p className="text-sm text-slate-500">
          As etapas do sábado, em ordem. Em cada uma, escolha de qual escala vêm as pessoas. A função é opcional: com ela, só
          aparecem os escalados com aquela função (ex: “Mensagem musical” na escala da Música).
        </p>
      </div>
      <EditorCulto
        inicial={data?.itens?.length ? data.itens : modeloPadrao(departamentos)}
        departamentos={departamentos.map((d) => ({ id: d.id, nome: d.nome }))}
      />
    </div>
  );
}
