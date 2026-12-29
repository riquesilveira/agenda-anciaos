import { notFound, redirect } from "next/navigation";
import { AbasEscalas } from "@/components/abas-escalas";
import { CompartilharImagem } from "@/components/compartilhar-imagem";
import { CabecalhoMes } from "@/components/moldura";
import {
  departamentosComEscala,
  listarDepartamentos,
  listarDiasEscala,
  listarMembros,
  listarPerfis,
  listarProgramacoes,
  escalasVisiveis,
  nomeDaIgreja,
  temEscalaPregacao,
} from "@/lib/consultas";
import { hojeISO, horaCurta, maiuscula, nomeDoMes, mesPermitido } from "@/lib/datas";
import { fotosDosMembros, dataComemorativa, textoEscalaWhatsapp } from "@/lib/escalas";
import { MESES_AUTOMATICA, mesesSeguintes } from "@/lib/sorteio";
import { departamentosQueLidera, ehLideranca, podeEditarProgramacao } from "@/lib/permissoes";
import { ultimoDiaDoMes } from "@/lib/resumo";
import { exigirPerfil } from "@/lib/sessao";
import { QuadroEscala } from "./quadro-escala";
import { ehMusica } from "@/lib/culto";
import { URL_SITE } from "@/lib/url";

export default async function EscalaDepartamento({
  params,
  searchParams,
}: {
  params: Promise<{ dep: string }>;
  searchParams: Promise<{ mes?: string; dia?: string }>;
}) {
  const { dep } = await params;
  const { mes: mesParam, dia: diaParam } = await searchParams;
  const { supabase, perfil } = await exigirPerfil();
  const hoje = hojeISO();
  const mes = mesPermitido(/^\d{4}-\d{2}$/.test(mesParam ?? "") ? mesParam! : hoje.slice(0, 7));

  // Tudo em paralelo (antes eram três rodadas de consultas, uma depois da outra).
  const [
    departamentos,
    comEscala,
    igreja,
    visiveis,
    comPregacao,
    membrosBase,
    diasBase,
    programacoesMes,
    { data: mensagem },
    perfis,
    { data: videosProvai },
  ] = await Promise.all([
    listarDepartamentos(supabase),
    departamentosComEscala(supabase),
    nomeDaIgreja(supabase),
    escalasVisiveis(supabase, perfil),
    ehLideranca(perfil) ? Promise.resolve(true) : temEscalaPregacao(supabase),
    listarMembros(supabase, dep),
    listarDiasEscala(supabase, dep, `${mes}-01`, ultimoDiaDoMes(mesesSeguintes(mes, MESES_AUTOMATICA).at(-1)!)),
    listarProgramacoes(supabase, `${mes}-01`, ultimoDiaDoMes(mes)),
    supabase.from("escala_mensagens").select("texto").eq("departamento_id", dep).maybeSingle<{ texto: string }>(),
    listarPerfis(supabase),
    supabase
      .from("provai_e_vede")
      .select("data, video_id, titulo")
      .gte("data", `${mes}-01`)
      .lte("data", ultimoDiaDoMes(mes))
      .returns<{ data: string; video_id: string; titulo: string }[]>(),
  ]);
  const departamento = departamentos.find((d) => d.id === dep);
  if (!departamento) notFound();
  // Participante só abre a escala dos ministérios que acompanha.
  if (visiveis && !visiveis.has(dep)) redirect("/escalas");
  // Quem tem conta no sistema aparece com a foto da conta (iniciais quando não tem).
  const fotos = fotosDosMembros(membrosBase, perfis);
  const comFoto = <T extends { id: string; foto_url: string | null }>(m: T): T => ({
    ...m,
    foto_url: m.foto_url ?? fotos.get(m.id) ?? null,
  });
  const membros = membrosBase.map(comFoto);
  const diasPeriodo = diasBase.map((d) => ({
    ...d,
    pessoas: (d.pessoas ?? []).map((p) => ({ ...p, membro: p.membro ? comFoto(p.membro) : p.membro })),
  }));
  const dias = diasPeriodo.filter((d) => d.data.startsWith(mes));
  // Programações do dia (da igreja, do distrito e da Associação, como Dia do Desbravador):
  // aparecem em destaque para o líder escalar de acordo com o dia.
  // Por enquanto só na escala da Música, e só datas comemorativas ("dia/semana de", feriados).
  const programacoesLocais = ehMusica(departamento.nome) ? programacoesMes.filter(dataComemorativa) : [];

  const podeEditar = podeEditarProgramacao(perfil, { departamento_id: dep }, departamentos);
  const editaveis = new Set(departamentosQueLidera(perfil, departamentos).map((d) => d.id));
  const link = (m: string) => `/escalas/d/${dep}?mes=${m}`;

  const abas = (
    <AbasEscalas
      ativa={dep}
      departamentos={departamentos}
      comEscala={
        // Teste: o master vê a aba da Sonoplastia mesmo sem escala ainda (os outros, só quando tiver).
        perfil.master ? new Set([...comEscala, ...departamentos.filter((d) => /sonoplast/i.test(d.nome)).map((d) => d.id)]) : comEscala
      }
      editaveis={editaveis}
      podeAbrirOutros={ehLideranca(perfil)}
      semPregacao={!comPregacao}
      meus={visiveis}
    />
  );
  const linhasEscala = dias.map((d) => ({
    data: d.data,
    titulo: [d.titulo, d.horario ? horaCurta(d.horario) : null].filter(Boolean).join(" · "),
    nomes: [
      ...(d.pessoas ?? []).map((p) => `${p.membro?.nome ?? "?"}${p.funcao ? ` (${p.funcao})` : ""}`),
      ...(d.mensagem_musical ? [`${d.mensagem_musical} (Mensagem musical)`] : []),
    ],
  }));
  const compartilhar =
    dias.length > 0 ? (
      <CompartilharImagem
        titulo={`Escala de ${departamento.nome}`}
        mes={maiuscula(nomeDoMes(mes))}
        igreja={igreja}
        linhas={linhasEscala}
        texto={textoEscalaWhatsapp({
          titulo: `Escala de ${departamento.nome}`,
          emoji: "📋",
          marcador: "👤",
          mes: maiuscula(nomeDoMes(mes)),
          igreja,
          linhas: linhasEscala,
        })}
        arquivo={`escala-${departamento.nome
          .toLowerCase()
          .normalize("NFD")
          .replace(/[^a-z0-9]+/g, "-")}-${mes}.png`}
        rotulo="Compartilhar a escala"
        pontos
      />
    ) : null;

  return (
    <div className="space-y-4">
      <QuadroEscala
        departamento={{ id: departamento.id, nome: departamento.nome }}
        membros={membros}
        diasIniciais={dias}
        diasPeriodo={diasPeriodo}
        podeEditar={podeEditar}
        hoje={hoje}
        mes={mes}
        programacoes={programacoesLocais}
        provai={
          // Só a Sonoplastia vê o vídeo do Provai e Vede de cada sábado.
          /sonoplast/i.test(departamento.nome.normalize("NFD"))
            ? Object.fromEntries((videosProvai ?? []).map((v) => [v.data, { video_id: v.video_id, titulo: v.titulo }]))
            : {}
        }
        urlBase={URL_SITE}
        modeloMensagem={mensagem?.texto ?? null}
        diaInicial={/^\d{4}-\d{2}-\d{2}$/.test(diaParam ?? "") ? diaParam : null}
        abas={abas}
        cabecalho={
          <CabecalhoMes
            mes={mes}
            link={link}
            direita={
              <div className="flex min-w-0 items-center gap-1">
                <span className="hidden truncate text-sm font-medium text-slate-500 sm:inline">
                  Escala de {departamento.nome}
                </span>
                {compartilhar}
              </div>
            }
          />
        }
      />
    </div>
  );
}
