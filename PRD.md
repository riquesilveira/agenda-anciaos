# PRD: IASD Agenda, Igreja do Aeroporto (v1)

## Problema
As programações da igreja vêm de três fontes: **Associação**, **distrito** e
**igreja local**. Hoje elas não estão num lugar só, e isso causa:

1. **Duplicidade ou choque:** o distrito ou a igreja marca algo na mesma data
   de uma programação da Associação.
2. **Líder esquecido:** o líder do departamento não fica sabendo, ou lembra em
   cima da hora. O ancião responsável não tem uma visão clara do que precisa cobrar.

## Objetivo
Um calendário único em que todos os anciãos e o pastor veem todas as
programações, e cada ancião é lembrado com antecedência de avisar os líderes
dos departamentos pelos quais é responsável:

> **Ancião Henrique**, em dezembro temos as seguintes programações:
> • **12/12 (sáb) 19h**: Culto Jovem (Jovens)
>   Você é o ancião responsável por Jovens: lembre Ana (líder de Jovens) sobre esta programação.
>   ⚠️ Líder ainda não avisado (faltam 20 dias)

## Usuários
| Quem | Acesso |
|---|---|
| 3 anciãos | Login. Veem tudo, cadastram e editam qualquer programação. Recebem o resumo dos seus departamentos. |
| Pastor | Login. Igual aos anciãos e recebe o resumo de todos os departamentos. |
| Líderes de departamento | Login por convite (link enviado pelo ancião no WhatsApp). Veem o calendário todo, mas só criam/editam/excluem programações locais dos departamentos que lideram. Sem aprovação. No máximo 2 líderes por departamento (líder + co-líder), garantido no banco. |
| Membros (associados das equipes) | Conta própria pelo link de entrada da igreja (escolhem "Sou participante" e os ministérios que querem acompanhar). Só veem a agenda e as escalas; não alteram nada nem veem o WhatsApp/link pessoal da equipe. No cadastro marcam os ministérios em que servem (`perfil_ministerios`): a aba Escalas abre neles e os outros ficam em "Outros ministérios"; mudam em Minha conta. Notificações do membro: avisos de nova programação só dos ministérios dele; se o WhatsApp da conta for o mesmo do cadastro na equipe, recebe "Você está na escala" (minutos depois de escalado) e o lembrete da véspera. Na agenda, filtro "⭐ Meus ministérios". Avisos por e-mail (Resend, remetente avisos@7lider.com.br): "Você está na escala" e o lembrete da véspera vão também para o e-mail do associado (campo opcional na equipe, visível só para quem gere) e para o e-mail da conta ligada; responder vai para os líderes do ministério. Só envia com RESEND_API_KEY e EMAIL_REMETENTE no servidor. Aparecem em Departamentos › Entraram pelo link, onde o ancionato pode remover. |
| Dono do 7Líder | `perfis.master`: vê o painel `/master` com todas as pessoas cadastradas em todas as igrejas (papel, igreja, departamentos, cadastro, último acesso, notificações). |

O pastor atende outras igrejas do distrito, mas a v1 é **só a Igreja do
Aeroporto**. O banco já tem `igreja_id` em tudo, então abrir para outras
igrejas depois não exige reescrever nada.

## Funcionalidades (v1)
| # | Funcionalidade | Status |
|---|---|---|
| 1 | Calendário mensal + lista, com cor por origem e filtro por departamento e origem | ✅ |
| 2 | Cadastro e edição de programação (título, data, horário, local, origem, departamento, descrição) | ✅ |
| 3 | Aviso de conflito (mesmo departamento no período, Associação no período, mesmo local e horário). É aviso, não bloqueio. Campanhas da Associação com mais de 3 dias não geram aviso | ✅ |
| 4 | Departamentos com ancião responsável e líder (nome + WhatsApp) | ✅ |
| 5 | "Minhas programações": resumo dos próximos 30 dias e do mês | ✅ |
| 6 | "Avisei o líder": marcar ou desmarcar, com quem marcou e quando | ✅ |
| 7 | Botão de WhatsApp com a mensagem pronta para o líder | ✅ |
| 8 | E-mail automático: resumo mensal (dia 1º) e semanal (toda segunda) | ✅ |
| 9 | Importar o calendário da Associação a partir do PDF anual (com ligação automática a departamentos) | ✅ |
| 11 | Programações de vários dias (Missão Calebe, 40 Dias de Oração…) | ✅ |
| 12 | Tratamento configurável por pessoa nos resumos (Ancião, Anciã, Pastor…) | ✅ |
| 10 | Histórico de quem criou e quem alterou | ✅ |

### Regra dos lembretes
"1 mês antes e depois toda semana":
- **Resumo semanal** (segunda): tudo dos seus departamentos nos **próximos 30 dias**.
  Cada programação aparece cerca de 4 vezes antes da data, sem configuração por evento.
- **Resumo mensal** (dia 1º): tudo do mês.
- Depois de "avisei o líder", a programação continua no resumo, marcada como ✅.

### Calendário da Associação
Chega em **PDF** (grade mensal, cor = origem: ANP, USB, DSA, Nacional,
Comissões). `scripts/extrair-calendario-pdf.py` converte para JSON e
`npm run importar` grava. O resumo do pastor não inclui eventos da Associação
sem departamento (são ~90 por ano e afogariam o resumo); eles aparecem no calendário.

### Aviso de nova programação
Quem cria uma programação vê o botão "Avisar no WhatsApp" (mensagem pronta,
a pessoa escolhe o grupo dos líderes). Todos da igreja veem em **Novidades**
(com contador no menu) e recebem e-mail automático quando `RESEND_API_KEY`
estiver configurada.

### Quem vê quais escalas
Anciãos/pastor: todas. Líder: todas as que têm equipe, com o próprio
departamento primeiro (marcado "seu") e a aba Escalas abrindo nele.
Participante: as que escolheu acompanhar, em Minha conta → "Ministérios que
acompanho" (`perfil_ministerios`), que muda a qualquer hora. A escala de outro departamento por link direto volta para /escalas.

### Culto (quarta, sábado e domingo)
Aba "Culto" no menu: dias de culto são quarta, sábado e domingo. Abre sempre
no próximo culto (o próprio dia, se houver culto hoje; a partir de 02/01/2027). No celular, o mês e uma fileira com os
dias de culto do mês e setas para trocar de mês ("Hoje"/"Próximo" marcado); no
computador, o programa à esquerda e o calendário do mês à direita. O ponto
indica que já há alguém escalado. Linha do tempo vertical em duas partes, Escola Sabatina e Culto;
tocar numa etapa mostra quem participa, tirado das escalas: cada etapa do
modelo (`culto_modelos`) aponta para a escala de um departamento (com filtro
opcional pela função) ou para a escala de pregação. Sem modelo salvo, usa o
padrão (`modeloPadrao`: Louvor 8h50 → Música; Escola Sabatina; Anúncios →
Comunicação; Adoração Infantil → Ministério da Criança; Provai e vede e
Dízimos → Mordomia; hinos e mensagens musicais → Música; Pregação → escala de
pregação). Quarta e domingo não têm modelo fixo: mostram as escalas daquele dia
(Música primeiro, como "Louvor") e a pregação daquele culto. Todas as etapas aparecem sempre; as sem ninguém escalado ficam "Ainda sem escala". Por enquanto não há tela para editar o modelo.

### Menu
Calendário, Escalas e Culto para todos; "Igreja" (rota /departamentos: link de entrada,
acessos, departamentos) só para anciãos/pastor. A aba Novidades saiu (o sininho
e as notificações cobrem isso; /novidades volta ao calendário).

### Escala de pregação oculta enquanto vazia
Para quem não é do ancionato (líderes e participantes), a aba Pregação só
aparece depois que algum ancião cadastrou pregador (`temEscalaPregacao`);
antes disso, "Escalas" leva direto à escala de um ministério da pessoa.
Anciãos e pastor sempre veem, para preencher.

### Horários dos lembretes da escala (Brasília)
- Quarta e domingo, 7h: "Hoje você está na escala" para quem está escalado
  no dia (app e e-mail; quem respondeu "Não posso" não recebe).
- Sexta, 18h: lembrete da escala de sábado para os associados (app e e-mail).
- Todo dia, 18h: os líderes recebem quem ainda falta avisar amanhã.
- Ao ser escalado: "Você está na escala" alguns minutos depois.

### Escala automática
Na escala de um departamento, quem monta (líder ou ancião) tem "Escala
automática": escolhe os dias da semana e quantas pessoas em cada um (ex: sábado 6, domingo 3, quarta 2; a última escolha fica lembrada no aparelho); o sistema
sorteia a equipe (`sortearEscala`, em `src/lib/sorteio.ts`) equilibrando quantas
vezes cada um entra, sem repetir a pessoa no mesmo dia e evitando dias
seguidos. Mostra a prévia ("Sortear de novo") e só grava ao "Salvar escala".
Completa o que falta no mês (a partir de hoje); quem já estava continua.

### Caixa de notificações (sininho)
Anciãos/pastor (da própria igreja) e o master (de todas) têm um sininho no topo
com as não lidas: cadastros novos pelo link (líder, participante, pedido de
ancião), programações criadas por outras pessoas e "Não posso" na escala (esse
também para os líderes do departamento). Tabela `notificacoes`: só o servidor
grava (`registrarNotificacao`, em `after()`); cada um lê as próprias e só marca
como lida. Abrir /notificacoes marca tudo como lido.

### Ancião da semana (rodízio)
Cada igreja tem um rodízio (`rodizio_semana`): a ordem dos anciãos e o sábado
em que o primeiro começa. A semana vai de **sábado a sexta** e cobre os cultos
de sábado, domingo e quarta; o revezamento é contínuo. Itens podem ser só um
nome (quem ainda não tem conta) ou ligados à conta. Na escala de pregação, cada
semana fica com a cor do ancião no calendário (legenda ao lado) e os cultos sem
responsável mostram "Semana de <nome>". Na sexta, ao pôr do sol
(Londrina), a conta do ancião da semana recebe "Feliz semana" com os pregadores
e as programações de sábado a sexta; sem rodízio, vale o responsável pelo culto
de sábado. Edição do rodízio: por enquanto direto no banco (sem tela).

### Escala de pregação
Cultos: sábado de manhã, quarta e domingo à noite (todos os do mês aparecem
automaticamente). Um ancião (ou o pastor) **assume** o culto e vira o
responsável; **só ele** edita pregador, WhatsApp, igreja de origem, tema,
situação do convite (a convidar → convidado → confirmado / recusou) e
observações, pode passar para outro ancião ou liberar. Botões de WhatsApp com
mensagem pronta de **convite** e de **lembrete**, e "Compartilhar escala" do mês.
Todos da igreja veem a escala. Regras garantidas no RLS (`escala_pregacao`).

### Escalas dos departamentos
Música, Sonoplastia, Diaconato… O líder cadastra a **equipe** (associados sem
login, com WhatsApp) e monta os **dias da escala em qualquer data**, com
várias pessoas e a função de cada uma. Quadro interativo: arrastar o nome
até o dia (computador) ou tocar no nome e no dia (celular). Botão **Avisar**
abre o WhatsApp do próprio líder com a mensagem pronta e marca como avisado.
**Avisar todos** passa pelos pendentes do dia um por um, e o atalho
"Amanhã: N para avisar" abre direto o dia. Às 18h da véspera o líder (ou,
sem líder com login, o ancião responsável) recebe uma notificação no celular
com quem falta avisar (`/api/cron/tick`, chamado a cada 10 min pelo pg_cron do Supabase, que também
mantém o Render acordado; roda uma vez por dia graças à tabela
`execucoes_agendadas`; o GitHub Actions fica só de reserva).
**Lembretes automáticos para associados:** cada associado tem um link pessoal
(`/m/<token>`, sem login) que o líder envia pelo WhatsApp (ícone do sino na
equipe). Ali a pessoa ativa as notificações no celular e confirma ("Confirmo" /
"Não vou poder") os próximos dias. Quem ativou recebe o lembrete às 18h da
véspera, fica marcado como avisado e sai da lista "para avisar" do líder. Uma
recusa notifica o líder na hora.
**Calendário da ANP em todas as igrejas:** os eventos da Associação valem para
todas. `scripts/importar.ts` grava o PDF novo em todas as igrejas; igreja nova
recebe a cópia sozinha (trigger em `igrejas`, função
`copiar_calendario_associacao`) e, ao cadastrar um departamento, os eventos da
ANP com esse nome se ligam a ele. O calendário do distrito não é copiado.
**Distrito compartilhado:** igrejas com o mesmo `igrejas.distrito` veem as
programações de origem "distrito" umas das outras (RLS
`igreja_do_meu_distrito`), sem cópia; só a igreja que cadastrou edita.
**Várias igrejas por pessoa (pastor do distrito):** `perfil_igrejas` lista as
igrejas liberadas; um seletor no topo troca a igreja aberta
(`trocar_igreja`, que muda `perfis.igreja_id`). Avisos e notificações seguem a
igreja aberta no momento.
**Feliz semana (ancião da semana):** todo sábado, depois do pôr do sol em
Londrina (`src/lib/por-do-sol.ts`), o ancião responsável pelo culto do próximo
sábado recebe uma notificação com os pregadores e as programações de domingo a
sábado (`/api/cron/tick`, tarefa `feliz_semana_anciao`, uma vez por sábado). A
notificação abre `/semana?inicio=<domingo>`.
**Fotos:** cada pessoa põe a própria foto em Minha conta; o associado que tem
conta no sistema aparece na escala com a foto da conta (casado pelo WhatsApp ou,
sem ele, pelo nome único). Não há envio de foto na escala. Storage, bucket
público "fotos" (`perfis/<id>.jpg`), reduzida no aparelho para 320px. Sem foto,
aparecem as iniciais.
**Trocar pessoa no dia:** no painel do dia, "Trocar" substitui quem foi escalado
(o aviso recomeça para a nova pessoa); fica em destaque quando a pessoa
respondeu "Não vou poder".
**Calendário no aparelho:** a página do calendário recebe o mês atual e os
vizinhos e filtra/troca de dia e de mês no próprio aparelho (arrastar para o
lado troca o mês); meses mais distantes vêm em segundo plano
(`programacoesDoPeriodo`). Ao escolher um dia, aparece a linha do tempo do dia
(horários à esquerda, blocos do início ao fim, faixa "Dia todo", linha do agora).
No computador, clicar no dia seleciona; o "+" do dia abre o cadastro rápido.
**Pregador em qualquer dia:** na grade da pregação, dia sem pregador fica limpo;
ancião/pastor clica em qualquer dia e um cartão (como o da agenda) pede culto,
pregador e observação (`definirPregador`: assume se o culto está livre,
atualiza se já é dele). Clicar no nome do pregador abre os detalhes.
**Culto especial na pregação:** além dos cultos fixos (quarta, sábado de manhã,
domingo à noite), qualquer dia pode ter um culto especial com nome próprio
(semana de oração, Santa Ceia…): o "+" no dia da grade abre o cadastro.
**Escala em imagem:** "Compartilhar" gera uma imagem da escala do mês no
próprio aparelho (`html-to-image`, em `components/compartilhar-imagem.tsx`) e
abre o compartilhar do celular; no computador, baixa o arquivo. Não gerar no
servidor: no plano free do Render isso trava o processo e derruba o site.
**Mensagem padrão do aviso:** cada departamento pode ter o próprio texto do
botão Avisar (tabela `escala_mensagens`), com marcadores {nome}, {quando},
{data}, {horario}, {programacao}, {funcao}, {departamento}. Sem texto próprio,
vale a mensagem do sistema. O WhatsApp do associado aceita qualquer formato e é
salvo como "(43) 99999-9999"; sem DDD, usa o do líder (ou o mais comum na equipe).
**Link de entrada (um só por igreja):** `/entrar?igreja=<id>` (também no
"Criar meu acesso" do login). A primeira etapa pergunta "Como você vai usar o 7Líder?":
**Sou líder** (escolhe os ministérios que lidera, até 2 líderes por ministério,
ou "Ancionato", que pede aprovação de um ancião; o ancionato é avisado e pode
remover) ou **Sou participante** (membro: escolhe os ministérios em que serve e
só vê). Nada vem marcado; `?como=lider|membro` só pré-seleciona (links antigos).

## Fora da v1
- Importar do Google Agenda (ainda não se sabe se o calendário da Associação chega por lá)
- Outras igrejas do distrito
- WhatsApp automático (API oficial é paga)
- Inscrições e lista de presença
- Programações recorrentes (cultos semanais)

## Stack
Next.js 15 (App Router) + Supabase (Auth + Postgres + RLS) + Resend (e-mail).
Site hospedado no **Render** (mesma conta do Helsis); resumos agendados pelo
**GitHub Actions**. Tudo cabe nos planos gratuitos.

### Dias disponíveis do associado
Ao cadastrar ou editar alguém da equipe, o líder marca os dias da semana em que a
pessoa pode participar (nenhum marcado = qualquer dia; `departamento_membros.dias_disponiveis`).
A escala automática só sorteia a pessoa nesses dias; na janela de escalar do celular,
quem não pode naquele dia aparece apagado no fim da lista (o líder ainda pode escalar).

### Pregador escolhido pela programação
Ao cadastrar uma programação, quem cria responde "Quem escolhe o pregador?":
"Não tem pregação / ancionato" ou "Eu / o departamento escolhe". Na
segunda, abre o nome do pregador (opcional; dá para preencher
depois editando). A programação aparece na escala de pregação no dia dela e
toma o lugar do culto fixo sem pregador do mesmo dia (quarta e domingo sempre;
sábado só se for de manhã ou sem horário). Se o ancionato já cadastrou um
pregador naquele culto, os dois aparecem. O nome também vai para a etapa
Pregação da linha do culto.

### Provai e Vede
O vídeo oficial de cada sábado vem do canal do YouTube "Provai e Vede | Oficial"
(página de vídeos e feed RSS), lido uma vez por dia pelo `/api/cron/tick` e
guardado em `provai_e_vede` (um por sábado; versões em Libras ficam de fora).
Só na escala da Sonoplastia: cada sábado mostra "Provai e Vede: título" na
lista e, ao abrir o dia, a capa com o link para o YouTube (não aparece na aba
Culto nem nos outros departamentos). O site downloads.adventistas.org bloqueia acesso
automático (desafio da Cloudflare), por isso a fonte é o YouTube.

### Programa do culto por igreja
Cada igreja tem o seu programa de sábado (`culto_modelos`, um por igreja). Na
aba Culto, quem o master escolheu (`perfis.edita_culto`, marcado no fim de
/culto/modelo) e o master veem "Editar programa" (/culto/modelo): horários,
ordem, nome das etapas e de qual escala vêm as pessoas. Ao salvar, as etapas
ficam em ordem de horário dentro de cada parte. "Voltar ao padrão" recarrega o
programa sugerido. Sem programa salvo, vale o padrão do 7Líder.

### Minha escala
`/minha-escala` lista onde a pessoa logada está escalada nos próximos 60 dias
(escalas dos departamentos e, para anciãos/pastor, os cultos de que são
responsáveis pela pregação). A conta é ligada ao associado da equipe pelo
e-mail ou WhatsApp (nunca pelo nome), pela função `minhas_escalas` (security
definer). O mesmo WhatsApp em várias equipes com o mesmo primeiro nome é a mesma
pessoa; em nomes diferentes (número de outra pessoa) é ignorado.
Sem e-mail nem WhatsApp (o líder só pôs o nome), liga pelo nome e sobrenome
(primeiro e último nome, sem acento: `nome_e_sobrenome`), desde que nenhuma
outra conta da igreja tenha o mesmo. Só o primeiro nome ("Bruno") liga se só
uma conta da igreja tem esse primeiro nome. A aba Culto mostra "Você neste culto" e
a tela inicial, "Suas próximas escalas" (14 dias).

### Programa por dia (sábado, quarta, domingo)
Cada etapa do `culto_modelos.itens` tem `dia` (`sabado`, `quarta`, `domingo`;
sem `dia` = sábado). O editor tem uma aba por dia e "Colar programa", que lê
linhas "08:50 Boas vindas" e sugere a escala de cada etapa pelo nome
(`lerProgramaColado`/`fonteSugerida`). Sem programa salvo para quarta ou
domingo, a aba Culto monta as etapas pelas escalas do dia.

Horário padrão: quarta 20h e domingo 19h (`horarioDoCulto`). Vale para a primeira etapa do culto sem programa salvo e para dias novos das escalas sem horário informado. Sábado segue o programa.

Na escala de pregação, programações locais da igreja que caem no culto de quarta ou domingo (sem pregador próprio; sábado não) aparecem num aviso amarelo em cima do culto ("Já tem programação neste dia"), para os anciãos não marcarem pregação por cima.

Na escala da Música (por enquanto só nela), para quem monta a escala (líder ou ancião), as datas comemorativas do dia (`dataComemorativa`: "dia/semana de", feriados, Calebe, Campori, Páscoa; programações da própria igreja sempre) aparecem como etiqueta amarela (da igreja e do distrito sempre; da Associação, menos reuniões e treinamentos de líderes — `marcaODiaNaEscala`).

Escala da Música: cada dia tem duas áreas sempre abertas, "Equipe de Louvor" (pessoas da equipe) e "Mensagem musical" (só um nome escrito à mão, `escala_dias.mensagem_musical`, porque quase sempre é alguém de fora). Na aba Culto, etapas "Mensagem musical" puxam só quem está na mensagem; as outras etapas da Música, só a Equipe de Louvor.

Pregação com rodízio: o responsável gravado é o ancião da semana (quando tem conta), mesmo se outro ancião cadastrou para ajudar; qualquer ancião pode cadastrar ou mudar o pregador (RLS em `20261229010000_pregacao_ajuda_entre_anciaos.sql`). Sem rodízio, continua: quem assume é o responsável e só ele altera.

### Quem usa o app instalado
Quando o 7Líder abre pelo ícone da tela inicial (modo standalone), o app chama
`registrar_app_instalado()` uma vez por dia (marca só a própria conta:
`perfis.app_instalado_em` na primeira vez e `app_usado_em` a cada dia). O painel
/master mostra o total "Com o app instalado", a etiqueta "app" em cada pessoa e
a data do último uso. Só conta a partir de 30/12/2026.

### Classes gamificadas (fase 1: só o professor usa)
Baseado no documento "Gestão Gamificada de Classes". Um departamento ativa as
classes (`classes_config`, pela página /classes: o master ou o ancionato). Quem
edita o departamento coordena: cria classes, escolhe professores (contas da
igreja) e define a pontuação da chamada e os níveis. Alunos são só um nome
(sem login, sem foto, sem contato); afastado sai da chamada e do ranking mas
guarda os pontos; dá para transferir de classe. Na classe: Chamada (presença,
Bíblia, visitante; um toque dá os pontos da config na hora), Ranking (pontos do
ano e nível), Lançar pontos (um ou vários alunos, com motivo; pode ser
negativo) e Alunos. Extrato por aluno com apagar lançamento. Dados dos alunos
só para a coordenação e os professores da classe (RLS `posso_na_classe`).
Por enquanto só no departamento dos Adolescentes (`ehDepartamentoDeClasses`).
O menu "Classes" aparece só para o líder dos Adolescentes (com as classes
ativas), para os professores e para o master. O master não vê a aba "Igreja"
(o painel /master tem o link para /departamentos).
Fora da fase 1: login de adolescentes, atividades e metas com entrega, loja de
moedas, fechamento do ano (o ranking já é por ano).

### Líder ajusta os próprios departamentos
Em Minha conta, o líder marca ou desmarca os departamentos que lidera (o mesmo
que escolhe no cadastro, sem aprovação). Nunca fica sem nenhum; o limite de 2
líderes por departamento continua valendo (avisa para falar com o ancionato).
Cada departamento novo gera um aviso na caixa do ancionato.
