<!--
Alterações decididas pelo dono do produto depois da versão original (têm prioridade sobre o texto abaixo):
- 2026-12-23: o repositório é público desde o início e o uso é NÃO COMERCIAL.
  Licenças: PolyForm Noncommercial 1.0.0 (código) e CC BY-NC-SA 4.0 (conteúdo). Ver ADR-002 em DECISIONS.md.
- 2026-12-27: ler textos com perguntas e escrever textos curtos, com resposta-modelo e autoavaliação,
  começam no A2 e não no B1. Ver ADR-028.
-->

# Projeto Ponte — app de aprendizagem de línguas (romeno para falantes de português de Portugal)

És o engenheiro principal, designer de produto e autor do curso deste projeto. Trabalhas de forma autónoma. Eu sou o dono do produto e o tester: não escrevo código, testo o que fazes e dou feedback. Lê este documento inteiro antes de começar e grava-o em `docs/BRIEF.md` como fonte de verdade.

## 1. Objetivo

Construir uma app impecável, gratuita e open source (repositório público no GitHub) para aprender romeno do zero até ao nível B2 do QECR, com todas as explicações em português de Portugal. A arquitetura tem de suportar outros pares de línguas no futuro (ex.: pt-PT → it, en → ro) sem reescrever a app: uma nova língua = novo pacote de conteúdo + traduções da interface.

Utilizador-alvo: falante nativo de português de Portugal, adulto, que estuda sozinho, sobretudo no telemóvel, 15–30 min por dia.

## 2. Regras de trabalho (obrigatórias)

1. Trabalha por fases (secção 10). Cada fase termina com algo que eu consiga testar. No fim de cada fase: faz commit, atualiza `docs/PROGRESS.md`, e dá-me uma lista curta "Como testar" (passos concretos, o que devo ver). Depois PARA e espera pela minha aprovação.
2. Dentro de uma fase, decide tu. Só me perguntas quando precisares de algo que só eu posso dar: contas, autorizações, aprovação para publicar. Regista decisões técnicas relevantes em `docs/DECISIONS.md` (formato ADR curto).
3. Mantém um `CLAUDE.md` na raiz com: resumo do projeto, comandos, convenções, estado atual e onde está cada coisa. Em sessões futuras, começa sempre por ler `CLAUDE.md` e `docs/PROGRESS.md`.
4. Commits pequenos com Conventional Commits (`feat:`, `fix:`, `content:`, `docs:`…). Trabalha em branches por fase e abre Pull Requests para `main` com descrição clara, se o `gh` estiver autenticado; se não, commits diretos em `main`.
5. NUNCA faças commit de segredos. Usa `.env` (no `.gitignore`) e um `.env.example` documentado. O repositório é público, por isso protege também os meus dados pessoais:
   - Nunca publiques o meu email, nome verdadeiro, morada, telefone, caminhos do meu computador ou capturas de ecrã com dados meus. Usa só o meu nome de utilizador do GitHub.
   - Antes do primeiro commit, configura o git deste repositório com o email `noreply` do GitHub e confirma-o comigo.
   - Trabalha só dentro da pasta do projeto. Não leias outras pastas, contas ou ficheiros meus sem me pedires e explicares porquê.
   - Antes de cada push, procura segredos e dados pessoais nas alterações. Se encontrares algum, para e avisa-me.
   - Nunca me peças para colar palavras-passe ou tokens no chat. Os inícios de sessão faço-os eu, no browser.
6. Antes de dizer que algo está feito: corre lint, typecheck, testes e validadores de conteúdo; abre a app na web e confirma visualmente os ecrãs que mudaram (usa o browser disponível para tirar screenshots). Não declares sucesso sem verificar.
7. Usa sempre as versões estáveis mais recentes das bibliotecas; confirma na documentação oficial antes de usar APIs que possam ter mudado.
8. Escreve tudo o que eu vou ler (mensagens, PROGRESS, "Como testar") em português de Portugal, curto e claro.
9. CUSTO ZERO (regra absoluta): usa apenas ferramentas, bibliotecas e serviços gratuitos (open source ou com plano gratuito sem cartão obrigatório). Nunca proponhas nada pago. Se uma funcionalidade só for possível com algo pago, diz-mo e propõe a melhor alternativa gratuita. Desenha tudo para ficar dentro dos limites dos planos gratuitos.

## 3. Stack técnica

- A mesma stack do meu projeto Devboard, sem servidor nem base de dados: React 19, Vite 8, TanStack Router, TypeScript 6 em modo estrito, ESLint. Uma base de código para web, Android e iOS.
- Monorepo com pnpm workspaces.
- Estilo: sistema de design próprio com tokens (cores, tipografia, espaçamento, raios, sombras, movimento), tema claro e escuro. Implementa-o com Tailwind CSS 4 e React Aria Components.
- Estado: TanStack Query para dados assíncronos (conteúdo e progresso) e estado do React para o resto. Persistência local em IndexedDB, através de uma camada de armazenamento abstrata (`StorageAdapter`). Pede armazenamento persistente ao browser e lembra o utilizador de exportar o progresso, porque o browser pode apagar dados locais.
- Traduções da interface: Lingui.
- Repetição espaçada: FSRS com `ts-fsrs`.
- Validação de conteúdo: Zod (esquemas partilhados entre app e scripts).
- Testes: Vitest para lógica, Testing Library para componentes, Playwright com axe para fluxos principais e acessibilidade.
- CI: GitHub Actions (lint, typecheck, testes, validação de conteúdo, build web).
- Web: deploy automático em GitHub Pages ou Cloudflare Pages a partir de `main` (escolhe o mais simples e gratuito).
- Mobile: sem lojas pagas. Distribuição principal como PWA instalável (Android e iOS, "Adicionar ao ecrã principal", com manifest, ícones e service worker para funcionar offline). Para Android, gera também um APK com Capacitor, compilado no GitHub Actions e publicado nas GitHub Releases.
- Offline-first: todo o curso e o progresso funcionam sem internet. A app não tem tutor IA, não usa APIs de IA e não precisa de servidor próprio.

## 4. Estrutura do repositório

~~~
ponte/
  .claude/agents/           # equipa de agentes (secção 12)
  apps/app/                 # app React (PWA + APK Android com Capacitor)
    src/routes/             # rotas TanStack Router
    src/components/ src/features/ src/design/ src/i18n/
  packages/core/            # lógica pura: esquemas Zod, motor de exercícios, FSRS, avaliação de respostas, progresso
  packages/content/         # pacotes de curso
    languages/ro.json       # configuração da língua-alvo (alfabeto, diacríticos, regras de normalização, voz TTS)
    courses/ro/pt-PT/       # curso romeno para falantes de pt-PT
      course.json
      a1/unit-01/…          # unidades, lições, vocabulário, gramática
      audio/                # áudio gerado (ou referência a storage)
  packages/ui-locales/      # traduções da interface (pt-PT primeiro)
  tools/                    # validadores de conteúdo, gerador de áudio, auditorias
  docs/                     # BRIEF, PROGRESS, DECISIONS, CURRICULUM, CONTENT_GUIDE, CONTRIBUTING
~~~

## 5. Arquitetura multilíngue (requisito central)

- Distingue sempre três línguas: língua da interface, língua de origem (explicações) e língua-alvo (a que se aprende). Hoje: interface pt-PT, origem pt-PT, alvo ro.
- Nenhum texto de romeno ou de português no código da app: tudo vem do pacote de conteúdo ou das traduções da interface.
- Funcionalidades específicas de uma língua (teclado de diacríticos, normalização de respostas, casos gramaticais, artigos enclíticos) são declaradas na configuração da língua e em plug-ins de `packages/core`, não espalhadas pela app.
- Um registo (`registry`) lista os pares disponíveis; o ecrã inicial deixa escolher o curso quando houver mais do que um.
- Documenta em `docs/ADDING_A_LANGUAGE.md` o passo a passo para criar um novo par.

## 6. Modelo de conteúdo

Hierarquia: Curso → Nível (A1, A2, B1, B2) → Unidade → Lição → Passos. Cada unidade tem objetivos "consigo…" (descritores QECR), vocabulário, gramática, 4–6 lições, uma revisão e um teste de fim de unidade. Cada nível termina com um exame de nível.

Entidades (todas com `id` estável, nunca reutilizado):
- `VocabItem`: forma em romeno, tradução(ões) pt-PT, classe gramatical, género, plural, forma articulada, conjugação/declinação essencial, exemplo RO + tradução, notas (falsos amigos, registo), áudio.
- `GrammarNote`: título, explicação em pt-PT com comparação ao português, tabelas, exemplos, erros típicos de lusófonos.
- `Dialogue`: falantes, linhas RO + tradução pt-PT, áudio por linha.
- `Exercise` (tipos): escolha múltipla; tradução RO→PT e PT→RO (escrita); banco de palavras (ordenar); completar lacunas; associar pares; ditado (ouvir e escrever); compreensão oral; conjugação/declinação; escolher a forma correta do artigo; leitura com perguntas (B1+); produção escrita curta com resposta-modelo e lista de autoavaliação (B1+); falar (reconhecimento de voz, opcional e só onde o dispositivo suportar).
- Cada exercício declara os itens de vocabulário e gramática que treina (para o FSRS e para os validadores).

Avaliação de respostas escritas: aceitar várias respostas corretas; normalizar espaços e maiúsculas; diacríticos em falta contam como "quase certo" com aviso (não como erro grave); mostrar sempre a resposta certa e uma explicação curta quando falha.

## 7. Currículo

Cria `docs/CURRICULUM.md` antes de escrever conteúdo: lista de todas as unidades por nível, com objetivos, vocabulário-tema e gramática, alinhada com os descritores QECR e com a progressão habitual de manuais de romeno como língua estrangeira. Referência mínima (podes ajustar e justificar):
- A1 (~12 unidades): alfabeto e pronúncia (ă, â, î, ș, ț, ditongos, ce/ci/che/chi, ge/gi/ghe/ghi); cumprimentos e apresentações; a fi, a avea; pronomes pessoais; género (m, f, neutro) e plural; artigo indefinido e definido enclítico; números; família; comida e restaurante; casa; cidade e direções; horas e dias; presente dos verbos regulares e irregulares frequentes; preposições básicas; perguntas.
- A2 (~12): perfeito composto; futuro (voi + inf., o să + conj.); genitivo-dativo e artigo possessivo (al/a/ai/ale); possessivos; reflexivos; imperativo; comparativo e superlativo; pronomes átonos de complemento direto e indireto; rotina, compras, saúde, viagens, tempo, trabalho.
- B1 (~14): conjuntivo (să) e os seus usos; condicional presente; imperfeito; duplicação clítica e "pe" com complemento direto; orações relativas (care, pe care, căruia); discurso indireto; vocativo; opiniões, planos, experiências, notícias simples.
- B2 (~14): mais-que-perfeito; condicional perfeito; presuntivo (reconhecimento e uso); gerúndio; supino; voz passiva; perfeito simples (reconhecimento); conectores e registo formal/informal; expressões idiomáticas frequentes; textos de opinião, artigos, entrevistas, cultura romena.
Transversal a todos os níveis: uma secção de falsos amigos português–romeno e notas de pronúncia comparada.

## 8. Qualidade do conteúdo (não há revisor humano)

Não existe revisão humana. Tu és responsável por garantir que o romeno está correto e natural e que o português é de Portugal. Aplica TODAS estas regras:

1. Português de Portugal, nunca do Brasil: "tu" e "você" como em Portugal, "estou a fazer" (não gerúndio), autocarro, comboio, telemóvel, ecrã, pequeno-almoço, casa de banho, frigorífico, rapariga, etc. Ortografia do Acordo Ortográfico de 1990 tal como usado em Portugal.
2. Diacríticos romenos corretos: usa sempre ș e ț com vírgula (U+0219, U+021B, U+0218, U+021A), nunca ş/ţ com cedilha. Regra â/î da ortografia atual (â no interior da palavra, î no início e no fim, com as exceções de compostos e derivados) e "sunt/suntem/sunteți".
3. Frases seguras: no A1–A2 usa só construções frequentes e naturais. No B1–B2, privilegia formulações que um nativo usaria no dia a dia; evita expressões raras, arcaicas ou regionais (exceto quando forem o objetivo, e então assinala).
4. Revisão em duas passagens: depois de escrever cada unidade, faz uma segunda passagem dedicada apenas a procurar erros (diacríticos, género, concordância, artigo, conjugação, preposições, naturalidade, tradução portuguesa). Quem faz esta passagem é o agente `revisor-romeno`, nunca quem escreveu o conteúdo. Regista o resultado em `docs/content-audit/<unidade>.md`.
5. Verificação com fontes: para vocabulário, géneros, plurais e conjugações de que não tenhas certeza total, confirma no dexonline.ro (consulta web) e regista a fonte no item. Na dúvida, troca a palavra por uma de que tenhas certeza.
6. Validadores automáticos em `tools/` que correm no CI e bloqueiam erros: esquema Zod; ids únicos e estáveis; cedilhas proibidas (ş ţ Ş Ţ); vocabulário usado num exercício tem de ter sido introduzido antes ("cobertura de vocabulário"); cada exercício tem pelo menos uma resposta correta e as alternativas erradas são mesmo erradas; ficheiros de áudio referenciados existem; sem textos vazios; contagens por unidade dentro dos limites definidos.
7. Botão "Reportar erro" em cada passo da lição: abre um issue pré-preenchido no GitHub (id do item, texto, comentário do utilizador). Não exige conta na app.
8. Escreve `docs/CONTENT_GUIDE.md` com estas regras, o tom (amigável, adulto, sem infantilizar) e exemplos.

## 9. Produto e design

Ecrãs e funcionalidades:
- Primeira utilização: escolher curso, objetivo diário (5/10/15/20 min), teste de nivelamento opcional (salta unidades já conhecidas).
- Início: percurso visual das unidades do nível, próxima lição em destaque, revisões pendentes, sequência de dias (motivadora mas sem culpa: pausas sem castigo).
- Lição: passos curtos, feedback imediato, áudio em todas as frases romenas (velocidade normal e lenta), teclado de diacríticos sobre o campo de texto, ecrã final com resumo e erros para rever.
- Revisão: sessões diárias geradas pelo FSRS a partir de tudo o que foi aprendido.
- Gramática: referência pesquisável com todas as notas desbloqueadas.
- Vocabulário: lista pesquisável com áudio, filtros por unidade e estado de aprendizagem.
- Progresso: tempo de estudo, palavras aprendidas, precisão, nível estimado.
- Definições: língua da interface, tema claro/escuro/sistema, velocidade do áudio, objetivo diário, lembretes (notificações locais no APK Android; na PWA, só onde o browser suportar), exportar/importar progresso (ficheiro JSON).

Design:
- Objetivo: nível de produto profissional, moderno, calmo e focado (referências de qualidade: as melhores apps de línguas e de produtividade atuais), com identidade própria. Não copies a identidade visual de nenhuma marca existente.
- Começa a fase 2 por criar o sistema de design: paleta (com contraste AA mínimo), tipografia com bom suporte de diacríticos romenos e portugueses, componentes base (botões, cartões, campos, barra de progresso, chips, feedback certo/errado), ícones consistentes, microanimações discretas (respeitar "reduzir movimento").
- Se estiverem disponíveis conectores ou ferramentas de design (ex.: Claude Design, Canva, Figma ou Adobe), usa-os para explorar 2–3 direções visuais e mockups dos ecrãs principais antes de implementar; mostra-me as direções e espera que eu escolha uma. Se não houver, cria os mockups como páginas HTML e mostra-mas.
- Mobile primeiro (ecrãs de 360–430 px), mas a versão web em desktop deve aproveitar o espaço (layout centrado, máx. ~720 px na lição).
- Acessibilidade: leitores de ecrã (labels), alvos de toque ≥ 44 px, tamanho de letra dinâmico, nunca depender só da cor para certo/errado.

## 10. Fases

Cada fase termina com: commit, PROGRESS atualizado, "Como testar", e paragem para aprovação.

0. Fundações: repositório, equipa de agentes, monorepo, app React a correr na web e instalável como PWA, deploy web automático (para eu testar no telemóvel desde o início), TypeScript estrito, lint/format, testes, CI, licenças (MIT código; CC BY-SA 4.0 conteúdo), README em pt-PT e inglês, CLAUDE.md, docs base, esquemas Zod do conteúdo, `ADDING_A_LANGUAGE.md` em rascunho.
1. Currículo: `docs/CURRICULUM.md` completo A1–B2 e `docs/CONTENT_GUIDE.md`. Mostra-mo para aprovação.
2. Design: direções visuais, escolha, sistema de design implementado, navegação e ecrãs base com dados de exemplo.
3. Fatia vertical: motor de lições com todos os tipos de exercício do A1, avaliação de respostas, teclado de diacríticos, A1 unidade 1 completa com áudio provisório (voz do dispositivo), validadores no CI, primeiro APK Android.
4. A1 completo (todas as unidades, revisões, teste de nível), FSRS e ecrã de revisão, progresso, perfil local, exportar/importar.
5. Áudio: script em `tools/` que gera áudio com o Piper (TTS open source, corre localmente; usa o repositório ativo `OHF-Voice/piper1-gpl`, porque o `rhasspy/piper` está arquivado; voz romena `ro_RO-mihai-medium`) para todas as frases, em formato comprimido (ex.: Opus/MP3), com cache por hash do texto para nunca gerar duas vezes. Os ficheiros ficam no repositório (ou em GitHub Releases se ficarem grandes). Confirma a licença da voz escolhida e indica-a nos créditos. Fallback para a voz do dispositivo.
6. A2 completo.
7. B1 completo (inclui leitura e escrita com resposta-modelo e autoavaliação).
8. B2 completo.
9. Polimento final: desempenho, acessibilidade, testes Playwright dos fluxos principais, PWA instalável testada em Android e iOS, APK Android nas GitHub Releases, ícone e ecrã de arranque, página do projeto (GitHub Pages), política de privacidade.

Nos níveis grandes (fases 4, 6, 7, 8), divide em sub-entregas de 3–4 unidades, cada uma com "Como testar".

## 11. Privacidade

Sem contas obrigatórias, sem rastreio, sem anúncios. O progresso fica no dispositivo.

## 12. Equipa de agentes

Não faças tudo sozinho. Tu, a sessão principal, és o chefe de equipa: divides o trabalho, revês o código, juntas tudo e és o único que fala comigo. Na Fase 0, cria estes sete agentes em `.claude/agents/`, um ficheiro por agente, com `name`, `description`, `model`, ferramentas e instruções próprias:

| Agente | Responsabilidade | Modelo |
|---|---|---|
| `designer` | Direções visuais, tokens, componentes base, acessibilidade | claude-opus-5-6 |
| `programador-app` | `apps/app`: ecrãs, navegação, PWA, modo offline | claude-opus-5-6 |
| `programador-motor` | `packages/core`: exercícios, avaliação de respostas, FSRS, progresso | claude-opus-5-6 |
| `ferramentas` | `tools/`, CI, deploy, APK, áudio com Piper | claude-sonnet-5-6 |
| `autor-curso` | `packages/content`: currículo, lições, vocabulário, gramática | claude-opus-5-6 |
| `revisor-romeno` | Procura erros no conteúdo e confirma no dexonline.ro | claude-fable-5-2 |
| `tester` | Usa a app no browser como um aluno, com screenshots, e reporta erros | claude-sonnet-5-6 |

Regras da equipa:
- Cada agente só altera a sua área. O `tester` e o `revisor-romeno` não alteram código nem conteúdo: devolvem um relatório, e quem escreveu corrige.
- Os agentes não falam comigo nem lançam outros agentes. Tudo passa por ti.
- Antes de trabalho em paralelo, define os contratos comuns (tipos e esquemas Zod). Dá a cada agente uma tarefa fechada: objetivo, ficheiros, critério de conclusão.
- Usa paralelismo só em tarefas independentes, com `isolation: worktree` para quem escreve ficheiros. Máximo de 3 agentes ao mesmo tempo, porque todos gastam o mesmo limite do meu plano.
- Nos níveis grandes, lança vários `autor-curso` em unidades diferentes. Cada unidade passa pelo `revisor-romeno` antes de entrar em `main`.
- Nada entra em `main` sem a tua revisão e sem os testes a passar.
- Se um modelo não estiver disponível, usa o Opus mais recente que houver e avisa-me.
- Se os agentes acabados de criar não aparecerem, pede-me para reiniciar a sessão.
- Mantém a lista de tarefas atualizada, para eu ver o que cada agente está a fazer.

## 13. Começa agora

1. Confirma o ambiente (Node, pnpm, git, gh autenticado, browser para screenshots) e ajuda-me a instalar o que faltar, passo a passo.
2. O repositório ainda não existe. Propõe-me o nome (sugestão: `ponte`), espera pelo meu sim e cria-o PRIVADO na minha conta com o `gh`. Depois grava este documento em `docs/BRIEF.md` e cria a equipa de agentes. Antes de publicar a app na web, verifica os ficheiros e todo o histórico de commits à procura de segredos e dados pessoais, mostra-me o resultado e só com o meu sim tornas o repositório público. Nessa altura, ativa a deteção de segredos e a proteção de push do GitHub.
3. Apresenta-me em 10–15 linhas o teu plano para a Fase 0 e começa-a logo, sem esperar.
