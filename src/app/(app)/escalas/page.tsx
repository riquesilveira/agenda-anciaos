import { redirect } from "next/navigation";
import Link from "next/link";
import { addMonths, format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { DeslizarMes } from "@/components/deslizar-mes";
import { GradeEscala } from "@/components/grade-escala";
import { NovoPregadorRapido } from "@/components/novo-pregador-rapido";
import { AbasEscalas } from "@/components/abas-escalas";
import { CompartilharImagem } from "@/components/compartilhar-imagem";
import { CabecalhoMes, Moldura, TituloLateral } from "@/components/moldura";
import { departamentosComEscala, listarDepartamentos, listarEscala, listarProgramacoes, listarPerfis, escalasVisiveis, meusMinisterios, nomeDaIgreja, obterRodizio, temEscalaPregacao } from "@/lib/consultas";
import { hojeISO, horaCurta, maiuscula, nomeDoMes, mesPermitido } from "@/lib/datas";
import { textoEscalaWhatsapp } from "@/lib/escalas";
import { departamentosQueLidera, ehLideranca } from "@/lib/permissoes";
import { cultosComEspeciais, nomeDoCulto, programacaoOcupaCulto, siglasAnciaos } from "@/lib/pregacao";
import { ultimoDiaDoMes } from "@/lib/resumo";
import { exigirPerfil } from "@/lib/sessao";
import { anciaoDaSemana, corDoRodizio } from "@/lib/rodizio";
import { assumirCulto } from "../acoes";

const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const mesVizinho = (mes: string, passo: number) => format(addMonths(parseISO(`${mes}-01`), passo), "yyyy-MM");

export default async function EscalaPregacao({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const params = await searchParams;
  const { supabase, perfil } = await exigirPerfil();
  // Escala de pregação vazia: só o ancionato vê (para preencher). Os outros vão para a escala de um ministério.
  if (!ehLideranca(perfil) && !(await temEscalaPregacao(supabase))) {
    const [deps, equipes, meus] = await Promise.all([
      listarDepartamentos(supabase),
      departamentosComEscala(supabase),
      perfil.papel === "membro" ? meusMinisterios(supabase, perfil.id) : Promise.resolve(new Set<string>()),
    ]);
    const destino =
      deps.find((d) => meus.has(d.id)) ??
      deps.find((d) => d.lideres?.some((l) => l.perfil_id === perfil.id)) ??
      deps.find((d) => equipes.has(d.id));
    if (destino) redirect(`/escalas/d/${destino.id}`);
    return <p className="cartao text-sm text-slate-600">Ainda não há escalas publicadas na sua igreja.</p>;
  }
  const hoje = hojeISO();
  const mes = mesPermitido(/^\d{4}-\d{2}$/.test(params.mes ?? "") ? params.mes! : hoje.slice(0, 7));
  const [escala, igreja, perfis, departamentos, comEscala, rodizio, programacoesDoMes, visiveis] = await Promise.all([
    listarEscala(supabase, `${mes}-01`, ultimoDiaDoMes(mes)),
    nomeDaIgreja(supabase),
    listarPerfis(supabase),
    listarDepartamentos(supabase),
    departamentosComEscala(supabase),
    obterRodizio(supabase),
    listarProgramacoes(supabase, `${mes}-01`, ultimoDiaDoMes(mes)),
    escalasVisiveis(supabase, perfil),
  ]);
  // Programações em que quem organiza escolhe o pregador (só as desta igreja; o distrito também é visível).
  const comPregadorProprio = programacoesDoMes.filter((p) => p.pregador_proprio && p.igreja_id === perfil.igreja_id && p.data.startsWith(mes));
  // Outras programações locais desta igreja em dia de culto: aparecem em destaque, para ninguém marcar pregação por cima.
  const noDiaDoCulto = programacoesDoMes.filter(
    (p) => !p.pregador_proprio && p.origem === "local" && p.igreja_id === perfil.igreja_id && p.data.startsWith(mes),
  );
  const ancionato = perfis.filter((x) => ehLideranca(x));
  const siglas = siglasAnciaos(ancionato);
  const porChave = new Map(escala.map((e) => [`${e.data}|${e.culto}`, e]));
  const cultos = cultosComEspeciais(mes, escala);
  const lideranca = ehLideranca(perfil);


  const abas = (
    <AbasEscalas
      ativa="pregacao"
      departamentos={departamentos}
      comEscala={
        // Teste: o master vê a aba da Sonoplastia mesmo sem escala ainda (os outros, só quando tiver).
        perfil.master ? new Set([...comEscala, ...departamentos.filter((d) => /sonoplast/i.test(d.nome)).map((d) => d.id)]) : comEscala
      }
      editaveis={new Set(departamentosQueLidera(perfil, departamentos).map((d) => d.id))}
      podeAbrirOutros={lideranca}
      meus={visiveis}
    />
  );
  // Legenda das cores do calendário: cada cor é a semana de um ancião do rodízio.
  const atual = anciaoDaSemana(rodizio, hoje);
  const legendaSemana = rodizio?.anciaos.length ? (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-700 lg:flex-col lg:gap-2">
      {rodizio.anciaos.map((a, i) => (
        <li key={i} className="flex items-center gap-2">
          <span className={`h-4 w-4 shrink-0 rounded ${corDoRodizio(a, i).ponto}`} />
          <span className={atual?.indice === i ? "font-semibold text-slate-900" : ""}>
            {a.nome}
            {atual?.indice === i && <span className="ml-1 text-xs font-normal text-indigo-700">(esta semana)</span>}
          </span>
        </li>
      ))}
    </ul>
  ) : null;
  // Legenda: sigla de cada ancião e o sinal de "sem responsável".
  const legenda = (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-700 lg:flex-col lg:gap-2">
      {ancionato.map((a) => {
        const s = siglas.get(a.id)!;
        return (
          <li key={a.id} className="flex items-center gap-2">
            <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${s.cor}`}>{s.sigla}</span>
            {a.nome}
          </li>
        );
      })}
      <li className="flex items-center gap-2 text-slate-500">
        <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-dashed border-slate-300 text-[10px] font-bold text-slate-400">?</span>
        sem responsável
      </li>
    </ul>
  );
  const linhasEscala = [
    ...cultos
      .filter((c) => porChave.has(`${c.data}|${c.culto}`) || !comPregadorProprio.some((p) => programacaoOcupaCulto(c.culto, p, c.data)))
      .map((c) => {
        const e = porChave.get(`${c.data}|${c.culto}`);
        return {
          data: c.data,
          titulo: [nomeDoCulto({ culto: c.culto, titulo: e?.titulo }), e?.horario ? horaCurta(e.horario) : null].filter(Boolean).join(" · "),
          nomes: e?.pregador_nome ? [e.pregador_nome] : [],
        };
      }),
    ...comPregadorProprio.map((p) => ({
      data: p.data,
      titulo: [p.titulo, p.hora_inicio ? horaCurta(p.hora_inicio) : null].filter(Boolean).join(" · "),
      nomes: p.pregador_nome ? [p.pregador_nome] : [],
    })),
  ].sort((a, b) => a.data.localeCompare(b.data));
  const compartilhar = (
    <CompartilharImagem
        titulo="Escala de pregação"
        mes={maiuscula(nomeDoMes(mes))}
        igreja={igreja}
        linhas={linhasEscala}
        texto={textoEscalaWhatsapp({
          titulo: "Escala de pregação",
          emoji: "📖",
          marcador: "🎤",
          mes: maiuscula(nomeDoMes(mes)),
          igreja,
          linhas: linhasEscala,
        })}
        arquivo={`escala-pregacao-${mes}.png`}
        rotulo="Compartilhar a escala"
        pontos
      />
  );

  return (
    <div className="space-y-5">
      <Moldura
        lateral={
          <>
            {legendaSemana && (
              <div className="space-y-2">
                <TituloLateral>Ancião da semana</TituloLateral>
                {legendaSemana}
                <p className="text-xs text-slate-500">Cada cor no calendário é a semana (sábado a sexta) de um ancião.</p>
              </div>
            )}
            {!legendaSemana && (
              <div className="space-y-2">
                <TituloLateral>Responsável pelo culto</TituloLateral>
                {legenda}
              </div>
            )}
          </>
        }
      >
        <CabecalhoMes
          mes={mes}
          link={(m) => `/escalas?mes=${m}`}
          direita={
            <div className="flex items-center gap-1">
              <span className="hidden text-sm font-medium text-slate-500 sm:inline">Escala de pregação</span>
              {compartilhar}
            </div>
          }
        />
        <div className="px-4 pb-3 sm:px-5">{abas}</div>
        <DeslizarMes mes={mes} anterior={`/escalas?mes=${mesVizinho(mes, -1)}`} proximo={`/escalas?mes=${mesVizinho(mes, 1)}`}>
          <GradeEscala mes={mes} hoje={hoje} cultos={cultos} porChave={porChave} siglas={siglas} podeAdicionar={lideranca} rodizio={rodizio} programacoes={comPregadorProprio} avisos={noDiaDoCulto} />
        </DeslizarMes>
        <div className="space-y-1.5 border-t border-slate-100 px-4 py-3 lg:hidden">
          {legendaSemana && <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Ancião da semana</p>}
          {legendaSemana ?? legenda}
        </div>
        {lideranca && (
          <NovoPregadorRapido
            existentes={escala.map((e) => ({
              data: e.data,
              culto: e.culto,
              pregador_nome: e.pregador_nome,
              observacoes: e.observacoes,
              titulo: e.titulo,
              // Com rodízio, os anciãos se ajudam: qualquer um pode cadastrar ou mudar o pregador.
              meu: e.anciao_id === perfil.id || Boolean(lideranca && rodizio?.anciaos.length),
              responsavel: e.anciao?.nome ?? null,
              pregador_whatsapp: e.pregador_whatsapp,
              tema: e.tema,
              horario: e.horario,
            }))}
            igreja={igreja}
            comRodizio={Boolean(rodizio?.anciaos.length)}
            remetente={{ nome: perfil.nome, papel: perfil.papel, tratamento: perfil.tratamento }}
          />
        )}
      </Moldura>

      {/* Lista antiga de cultos: no celular as linhas da escala já mostram tudo. */}
      <ul className="hidden space-y-2 lg:block">
        {cultos.map((c) => {
          const e = porChave.get(`${c.data}|${c.culto}`);
          const meu = e?.anciao_id === perfil.id;
          const passou = c.data < hoje;
          const d = parseISO(c.data);
          return (
            <li key={`${c.data}|${c.culto}`} className={passou ? "opacity-55" : ""}>
              <div className={`flex items-center gap-3 rounded-xl border bg-white p-2.5 shadow-sm ${meu ? "border-indigo-300" : "border-slate-200"}`}>
                <Link href={`/escalas/${c.data}/${c.culto}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <div className={`flex w-14 shrink-0 flex-col items-center rounded-lg py-1.5 ${c.culto === "sabado_manha" ? "bg-indigo-50" : "bg-slate-50"}`}>
                    <span className="text-[10px] font-bold tracking-wider text-indigo-700 uppercase">
                      {format(d, "MMM", { locale: ptBR }).replace(".", "")}
                    </span>
                    <span className="text-2xl leading-none font-bold">{d.getDate()}</span>
                    <span className="text-[11px] text-slate-500">{DIAS[d.getDay()]}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-500">{nomeDoCulto({ culto: c.culto, titulo: e?.titulo }, true)}</p>
                    <p className={`truncate font-semibold ${e?.pregador_nome ? "text-slate-900" : "text-slate-400"}`}>
                      {e?.pregador_nome ?? "Pregador a definir"}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                      {e ? (
                        <>
                          <span className="text-slate-500">
                            Resp.: {meu ? "você" : e.anciao?.nome ?? "—"}
                          </span>
                        </>
                      ) : anciaoDaSemana(rodizio, c.data) ? (
                        <span className="text-slate-500">Semana de {anciaoDaSemana(rodizio, c.data)!.nome}</span>
                      ) : (
                        <span className="text-slate-400">Sem ancião responsável</span>
                      )}
                    </div>
                  </div>
                </Link>
                {!e && lideranca && !passou && (
                  <form action={assumirCulto}>
                    <input type="hidden" name="data" value={c.data} />
                    <input type="hidden" name="culto" value={c.culto} />
                    <button className="botao px-3 py-1.5 text-xs">Assumir</button>
                  </form>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <p className="hidden text-xs text-slate-500 lg:block">
        {lideranca
          ? "Toque em “Assumir” para ficar responsável por um culto. Só o ancião responsável altera o pregador."
          : "A escala é montada pelo ancionato."}
      </p>
    </div>
  );
}
