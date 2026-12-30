import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Voltar } from "@/components/voltar";
import { normalizarNiveis } from "@/lib/classes";
import { carregarClasses } from "@/lib/consultas";
import { exigirPerfil } from "@/lib/sessao";
import { FormConfig } from "./form-config";

export const metadata: Metadata = { title: "Pontuação e níveis · 7Líder" };

export default async function ConfigClasses({ params }: { params: Promise<{ dep: string }> }) {
  const { dep } = await params;
  const { supabase, perfil } = await exigirPerfil();
  const { configs, departamentos, coordena } = await carregarClasses(supabase, perfil);
  const config = configs.find((c) => c.departamento_id === dep);
  if (!config || !coordena(dep)) notFound();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Voltar href="/classes" rotulo="Classes" />
      <div>
        <h1 className="text-xl font-bold">Pontuação e níveis</h1>
        <p className="text-sm text-slate-500">{departamentos.find((d) => d.id === dep)?.nome}</p>
      </div>
      <FormConfig config={{ ...config, niveis: normalizarNiveis(config.niveis) }} />
    </div>
  );
}
