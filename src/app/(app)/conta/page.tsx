import { AtivarNotificacoes } from "@/components/ativar-notificacoes";
import { tratamento } from "@/lib/resumo";
import { exigirPerfil } from "@/lib/sessao";
import Link from "next/link";
import { LogOut, ShieldCheck } from "lucide-react";
import { sair } from "../acoes";
import { FormPerfil } from "./form-perfil";
import { FormSenha } from "./form-senha";
import { FotoPerfil } from "./foto-perfil";
import { MeusMinisterios } from "./meus-ministerios";
import { listarDepartamentos, meusMinisterios } from "@/lib/consultas";

export default async function MinhaConta() {
  const { supabase, perfil } = await exigirPerfil();
  const membro = perfil.papel === "membro";
  // Líder e participante escolhem quais escalas acompanham (anciãos/pastor já veem todas).
  const acompanha = membro || perfil.papel === "lider";
  const [departamentos, meus] = acompanha
    ? await Promise.all([listarDepartamentos(supabase), meusMinisterios(supabase, perfil.id)])
    : [[], new Set<string>()];

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div>
        <h1 className="text-lg font-semibold">Minha conta</h1>
        <p className="text-sm text-slate-500">{perfil.email}</p>
      </div>

      {perfil.master && (
        <Link href="/master" className="cartao flex items-center gap-3 border-indigo-200 bg-indigo-50/50 hover:bg-indigo-50">
          <ShieldCheck size={20} className="text-indigo-700" />
          <div>
            <h2 className="font-semibold">Painel master</h2>
            <p className="text-sm text-slate-500">Quem já se cadastrou, em todas as igrejas.</p>
          </div>
        </Link>
      )}

      <section className="cartao space-y-2">
        <h2 className="font-semibold">Sua foto</h2>
        <FotoPerfil id={perfil.id} nome={perfil.nome} foto={perfil.foto_url} />
        <p className="text-xs text-slate-500">Aparece no topo do site e para a equipe. A foto é reduzida no seu celular antes de enviar.</p>
      </section>

      {acompanha && (
        <MeusMinisterios
          lider={!membro}
          departamentos={departamentos
            .filter((d) => !d.lideres?.some((l) => l.perfil_id === perfil.id))
            .map((d) => ({ id: d.id, nome: d.nome, sigla: d.sigla }))}
          marcados={[...meus]}
        />
      )}

      <FormPerfil perfil={perfil} comoAparece={tratamento(perfil)} />

      <AtivarNotificacoes modo="conta" />

      <FormSenha email={perfil.email} />

      <form action={sair} className="cartao flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Sair da conta</h2>
          <p className="text-sm text-slate-500">Desconecta você deste aparelho.</p>
        </div>
        <button className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50">
          <LogOut size={16} /> Sair
        </button>
      </form>
    </div>
  );
}
