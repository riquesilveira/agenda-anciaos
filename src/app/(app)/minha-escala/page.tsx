import { ListaCompromissos } from "@/components/lista-compromissos";
import { Voltar } from "@/components/voltar";
import { hojeISO, somarDias } from "@/lib/datas";
import { meusCompromissos } from "@/lib/minha-escala";
import { exigirPerfil } from "@/lib/sessao";

/** Minha escala: onde a pessoa está escalada nos próximos 60 dias. */
export default async function MinhaEscala() {
  const { supabase, perfil } = await exigirPerfil();
  const hoje = hojeISO();
  const itens = await meusCompromissos(supabase, perfil, hoje, somarDias(hoje, 60));

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Voltar href="/culto" rotulo="Voltar ao culto" />
      <div>
        <h1 className="text-lg font-semibold">Minha escala</h1>
        <p className="text-sm text-slate-500">Onde você está escalado(a) nos próximos dias.</p>
      </div>
      {itens.length ? (
        <ListaCompromissos itens={itens} hoje={hoje} />
      ) : (
        <div className="cartao space-y-1 text-sm text-slate-600">
          <p className="font-medium text-slate-800">Você não está em nenhuma escala nos próximos 60 dias.</p>
          <p>
            Se acha que deveria estar, confira com o líder do departamento se o seu e-mail ou WhatsApp na equipe é o mesmo da
            sua conta.
          </p>
        </div>
      )}
    </div>
  );
}
