# Decisões

## ADR-001 — TypeScript 6.0 em vez de 7

2026-12-23. O brief pede TypeScript 6. Já existe o 7, mas o `typescript-eslint` só suporta versões abaixo de 6.1. **Decisão:** fixar `~6.0`. Rever quando o `typescript-eslint` suportar o 7.

## ADR-002 — Repositório público com licenças não comerciais

2026-12-23. O dono do produto quis o repositório público desde o início, para usar o GitHub Actions gratuito, e só com uso não comercial. MIT e CC BY-SA 4.0 (brief original) permitem uso comercial. **Decisão:** PolyForm Noncommercial 1.0.0 no código e CC BY-NC-SA 4.0 no conteúdo. **Consequência:** pela definição da OSI, isto não é «open source»; os textos dizem «código aberto para uso não comercial».

## ADR-003 — GitHub Pages

2026-12-23. O GitHub Pages é gratuito em repositórios públicos e não exige outra conta. **Decisão:** publicar a partir do CI, só com os testes a passar. A app vive em `/ponte/` e o `404.html` é uma cópia do `index.html`, para as rotas internas abrirem diretamente.

## ADR-004 — Atualizações da PWA com confirmação

2026-12-23. Uma atualização automática podia recarregar a app a meio de uma lição. **Decisão:** mostrar um aviso e só atualizar quando a pessoa aceitar.

## ADR-005 — Traduções com ids explícitos e sem macros

2026-12-23. O brief proíbe português no código. As macros do Lingui põem o texto de origem no código. **Decisão:** usar `i18n._('area.chave')` e escrever o texto só no catálogo `.po`. O CI falha se o catálogo estiver desatualizado, e os testes de componentes falham se faltar uma tradução nos ecrãs que abrem.

## ADR-006 — Uma unidade em seis ficheiros

2026-12-23. Uma unidade inteira num só JSON seria difícil de rever. **Decisão:** `unit.json` (dados gerais, revisão e teste), `vocab.json`, `grammar.json`, `dialogues.json`, `exercises.json` e `lessons.json`. O validador junta-os e valida o conjunto com `unitSchema`.

## ADR-007 — Sem `eslint-plugin-jsx-a11y`

2026-12-23. O plugin ainda não suporta o ESLint 10. **Decisão:** garantir a acessibilidade com React Aria e com o axe em testes de browser.

## ADR-008 — Direção visual «Palavra»

2026-12-23. O dono do produto escolheu a direção Palavra entre três (`docs/design/`). **Decisão:** o romeno aparece sempre em Ysabeau e o português em Commissioner, ambas OFL e servidas pela app. A cor de marca, com peso mais grosso, só aparece nas partes da palavra que mudam (artigo e terminação) e na ação principal. As partes que mudam escrevem-se nos dados entre `[ ]`: `[o] cas[ă]`.

## ADR-009 — Dados de exemplo na Fase 2

2026-12-23. Os ecrãs precisam de dados antes de haver unidades e progresso. **Decisão:** `packages/content/demo/`, com ids `demo.*` e esquema próprio, e um aviso na app. Desde a Fase 3, só servem o ecrã `/design`.

## ADR-010 — Tema copiado para o `localStorage`

2026-12-24. As preferências vivem no IndexedDB, através da `StorageAdapter`, mas este responde tarde demais e o ecrã piscava ao abrir com o tema forçado. **Decisão:** `applyTheme` guarda uma cópia do tema no `localStorage`, e o `index.html` lê-a antes do primeiro desenho. A escolha verdadeira continua nas preferências.

## ADR-011 — O que a Fase 3 guarda no dispositivo

2026-12-24. **Decisão:** guardam-se, com versão e validação ao ler, a lição a meio (para retomar), as lições concluídas e o registo das respostas por item treinado. Esse registo é o que o FSRS vai usar na Fase 4, para não se perder o que já foi estudado.

## ADR-012 — APK com Capacitor

2026-12-24. **Decisão:** o APK usa a mesma app, compilada com a base `/`, id `io.github.empolyan.ponte`, sem permissões além das necessárias. O WebView do Android não tem síntese de voz, por isso o som usa um plugin gratuito. O CI compila o APK e deixa-o como artefacto; a publicação numa Release só acontece com a aprovação do dono do produto. Mínimo: Android 8. A app só pede `INTERNET`, para o servidor local do Capacitor. Sem chave de assinatura própria, cada APK leva uma chave de teste diferente e não atualiza o anterior; por isso, o workflow recusa publicar sem ela.

## ADR-013 — Regras do motor de lições

2026-12-24. **Decisão:**

- «Quase certo» é só para sinais em falta (e hífen trocado por espaço em romeno). Uma gralha é erro, porque em romeno uma letra muda a forma da palavra. «Quase» conta como acerto na nota.
- Um exercício errado volta no fim da lição, até 3 vezes ao todo. No teste não se repete.
- Ouvir e falar podem saltar-se: não conta como erro nem como treino. Falar sem ser percebido também não conta como erro, porque o reconhecimento de voz falha muito.
- Só a primeira resposta de cada sessão entra no registo que o FSRS vai usar.
- A lição seguinte abre quando se chega ao fim da anterior. Chumbar no teste não tranca a unidade seguinte.
- O Início mostra os dias de estudo no total, e não uma sequência: uma pausa, por maior que seja, não tira nada. (Alterado na Fase 4: antes, 8 dias parado faziam voltar a 1.)

## ADR-014 — Separadores e microfone

2026-12-24. **Decisão:** cada gravação lê, junta e escreve numa só transação, por isso dois separadores somam-se; na mesma lição, o mais atrasado segue o mais avançado. O reconhecimento de voz só começa com o acordo da pessoa, porque muitos browsers enviam o som para um servidor do fabricante. No APK, os exercícios de falar saltam-se.

## ADR-015 — Revisão espaçada

2026-12-24. **Decisão:** o FSRS (`ts-fsrs`) agenda itens, palavras e notas de gramática, e não exercícios. O estado calcula-se a partir do registo de respostas (ADR-011), que continua a ser a única fonte de verdade: mudar de versão ou de parâmetros não perde nada. «Errado» vale «Again», «quase» vale «Hard» e «certo» vale «Good»; não se pede à pessoa que se avalie. Cada sessão diária junta exercícios já conhecidos que treinem os itens em dia. A app nunca acumula culpa: há um limite por sessão, e o que sobra fica para depois.

## ADR-016 — Entregas da Fase 4

2026-12-24. O A1 sai em quatro entregas: unidades 2 a 4 com a revisão diária e exportar/importar; 5 a 7; 8 a 10; 11 e 12 com o exame de nível. As unidades de uma entrega escrevem-se por ordem, porque cada uma só pode usar o que as anteriores ensinaram.

## ADR-017 — Como funciona a revisão diária

2026-12-24. **Decisão:**

- Usa-se só o modelo de memória FSRS-6 do `ts-fsrs`, em dias inteiros. Cada dia local conta como uma revisão por item: manda a primeira resposta; falhar metade das vezes ou mais conta como esquecimento.
- «Aprendida» quer dizer que a palavra aguenta 21 dias ou mais sem rever. Um erro volta a «a aprender».
- A sessão só usa exercícios já vistos. Ficam de fora os testes, para não os gastar, e os de falar, que não medem a memória. Se não houver nenhum para uma palavra, gera-se um: escrevê-la a partir da tradução, com a primeira letra e o número de letras.
- Uma vez sim, outra não, a revisão pede a palavra escrita de memória, em vez de a reconhecer. Se o curso só tiver exercícios de reconhecer para essa palavra, usa-se o gerado.
- Uma frase já revista só volta ao fim de 7 dias, se der para treinar a palavra de outra maneira. Se não der, pede-se só a palavra. Cada sessão tem no máximo dois exercícios de pares. Numa simulação de dois meses com as unidades 1 a 4 e 85 % de respostas certas, as frases repetidas em menos de uma semana desceram de 32 % para 12 %.
- O dia em que se acabou uma revisão fica guardado (`reviewedOn`): começar outra a seguir não a desfaz.
- O progresso passou à versão 2, que diz o que cada sessão somou. É o que permite juntar dois dispositivos sem contar a dobrar. A versão 1 converte-se ao ler.

## ADR-018 — Nenhuma resposta certa dada como errada

2026-12-24. Não há revisor humano, e recusar uma resposta certa é o erro que mais desanima. **Decisão:** o validador corre o próprio motor da app sobre todas as respostas aceites e alternativas erradas, e confronta cada exercício com as traduções que o curso dá noutros sítios (vocabulário, exemplos, diálogos, exercícios). As respostas aceites podem juntar variantes numa linha, com `( | )`, para as listas serem completas e fáceis de rever.

## ADR-019 — Ecrãs da revisão e cópias do progresso

2026-12-24. **Decisão:**

- A pessoa vê só o que a próxima sessão treina, nunca o total em atraso. Acabada uma sessão, o dia fica feito, mesmo que sobre alguma coisa. A duração estima-se em 40 segundos por exercício.
- Uma unidade só conta como feita com o teste passado, mas não passar nunca tranca a seguinte.
- O ficheiro exportado leva o progresso e as definições, e nada sobre a pessoa ou o dispositivo. Importar junta ao que já existe. As definições só se aplicam se a pessoa quiser; o acordo para falar nunca se importa, porque se dá em cada dispositivo.
- No APK, a cópia sai pelo menu de partilha do Android (`@capacitor/filesystem` e `@capacitor/share`). O `FileProvider` só dá acesso à pasta `exports/` da cache.
- O lembrete de exportar aparece a partir de 3 dias de estudo, no máximo num dia por mês, e não aparece no dia em que se importou uma cópia.
- No browser, o percurso completo testa-se numa só unidade; as outras têm um teste rápido que mostra cada passo. O tempo não cresce com o conteúdo.

## ADR-020 — Numa lição, a nota de gramática mostra o essencial

2026-12-25. No teste como aluno, uma nota chegava a ocupar quatro ecrãs de telemóvel antes do primeiro exercício. **Decisão:** na lição ficam à vista o título, o resumo, as tabelas, os exemplos e os erros típicos. A explicação e a comparação com o português abrem em «Ver a explicação completa». Na área Gramática está tudo aberto. O resumo e as tabelas têm de chegar para os exercícios que vêm a seguir, e quem revê uma unidade confirma-o. Num telemóvel, a letra de uma tabela larga encolhe um pouco para caber; se tivesse de encolher demais, a pessoa do verbo passa para cima das formas.

## ADR-021 — Exame de nível

2026-12-25. **Decisão:**

- O exame vive em `<nível>/exam.json`, com exercícios próprios. Tem quatro partes que contam para a nota (ouvir, ler, vocabulário e gramática, escrever) e uma de falar, opcional, que não conta.
- Segue as regras do teste de unidade (ADR-013): não repete os erros, retoma-se a meio, pode repetir-se, e o que se salta não conta como erro. Uma parte toda saltada aparece como não feita.
- Guardam-se a melhor nota e a última. O progresso continua na versão 2, com um campo opcional. O campo entrou antes de a versão 2 ser publicada: nenhuma app publicada o desconhece.
- No fim, mostra o resultado de cada parte e as unidades com mais palavras e notas falhadas. O último resultado volta a ver-se a partir da entrada do exame, no mesmo dispositivo, até se começar outro.
- Abre quando se chega ao fim do nível e fica fora da sequência do curso: não tranca o nível seguinte. Os exercícios não entram na revisão diária, mas as respostas contam para a memória das palavras.
- No A1, a parte de ler usa `multipleChoice` com o texto no enunciado. O tipo `reading` chegou depois, no A2 (ADR-028).

## ADR-022 — Escrever dentro da frase

2026-12-25. Num telemóvel, com o teclado aberto, a frase por completar e os campos por baixo não cabiam no ecrã ao mesmo tempo. **Decisão:**

- Nos exercícios de completar, a lacuna é o próprio campo e cresce com o que se escreve. A letra desce com o comprimento da frase e não muda ao verificar. As conjugações mantêm um campo por forma, porque são tabelas.
- O que se escreveu e ainda não se verificou guarda-se em `sessionStorage`, só para o exercício que está no ecrã. É uma exceção ao `StorageAdapter`, como a cópia do tema (ADR-010): não é progresso, e perde-se ao fechar o separador.
- Uma resposta comprida passa para a linha seguinte, com um traço por linha, para se ver tudo o que se escreveu. Por isso a lacuna é um `textarea`, e Enter continua a verificar.
- «Não sei» corrige o que já se escreveu e só dá por perdido o que falta.

## ADR-023 — A página só corre código da própria app

2026-12-26. A app não tem servidor nem contas, mas um script de fora podia ler o progresso ou mudar o que se vê. **Decisão:** uma Content-Security-Policy, escrita na página ao compilar, só deixa correr os ficheiros da app e não a deixa falar com outros sites. As ações do CI ficam presas a um commit exato, e o Dependabot propõe as atualizações. **Consequência:** qualquer serviço ou script externo novo obriga a mudar a regra em `vite.config.ts`. O GitHub Pages não deixa escolher cabeçalhos, por isso não dá para impedir que outro site mostre a app dentro de uma moldura. O APK fica sem a regra: em telemóveis antigos, o Capacitor põe um script seu na página.

## ADR-024 — Mostrar onde está o erro

2026-12-26. A explicação de um exercício é igual para todos: a quem falhava só a hora, falava de palavras certas. **Decisão:**

- Na resposta certa, as palavras que falharam ficam sublinhadas, com uma faixa cinzenta. Uma palavra a mais aparece riscada no que a pessoa escreveu. Quando é a ordem que falha, a app di-lo.
- Compara-se com a resposta aceite mais próxima, para nunca apontar uma palavra que também estava certa.
- Não se aponta nada quando menos de metade das palavras coincide, nem numa resposta de uma só palavra: não ajudava.
- Os sinais em falta continuam a ter o seu aviso próprio e não contam como diferença.

## ADR-025 — O conteúdo é validado na compilação

2026-12-26. Ao abrir, a app carregava e voltava a validar todas as unidades já começadas. Num telemóvel lento simulado, demorava 2,2 s com doze unidades, e o tempo crescia com o curso. **Decisão:** a compilação junta os seis ficheiros de cada unidade (ADR-006) num só, já validado por `unitSchema`, e a app confia nele. Das unidades fechadas continua a ler só o título. Com doze unidades, passou a abrir em cerca de 1,2 s, perto do que demora com três. **Consequência:** uma unidade com erros faz falhar a compilação, em vez de falhar no dispositivo. O exame e os dados do curso, que são pequenos, continuam a validar-se ao abrir.

Medido outra vez a 2026-12-27, num telemóvel seis vezes mais lento do que este computador e com as unidades todas começadas: cerca de 1,0 s com 12 e 1,2 a 1,5 s com 24. Não se mexe por agora. Volta-se a medir no B1.

## ADR-026 — Áudio gerado: o que se grava e onde fica

2026-12-27. A voz do Piper foi ouvida e aceite. **Decisão:**

- Grava-se só a velocidade normal, em MP3 a 48 kbps. O «Devagar» é a app que abranda: gravar as duas ocupava mais do dobro.
- O acento de cada palavra confirma-se no dexonline antes de gerar. A voz decide o acento por regras e falha em palavras básicas (_bunic_, _fratele_), e quem aprende não tem como dar por isso.
- Os sons ficam em GitHub Releases, um ficheiro por nível, e a publicação do site vai buscá-los. Um nível são cerca de 25 MB, e cada correção mudava centenas de ficheiros: no repositório, o histórico crescia para sempre.
- No repositório ficam as correções e a ferramenta, que chegam para voltar a gerar tudo.

## ADR-027 — Como a app toca e guarda os sons

2026-12-27. **Decisão:**

- Cada unidade tem um `audio.json` com o ficheiro de cada texto. Os campos `audio` do conteúdo saíram dos esquemas: nunca se usaram, e o mesmo texto aparece em muitos sítios.
- Se um texto não tiver som gravado, ou não se conseguir ir buscá-lo, lê-o a voz do dispositivo. É o que acontece com respostas certas diferentes da principal, que são milhares e não se gravam.
- Os sons de uma unidade guardam-se no dispositivo quando ela abre, uns segundos depois de a app arrancar: cerca de 2 MB por unidade. Com a poupança de dados ligada, guarda-se só o que se ouve. O service worker não os inclui: quem começa não espera pelo curso inteiro.
- Os sons nunca ocupam os últimos 50 MB do espaço da app, que ficam para o progresso. Só se apagam os que já nenhum texto do curso usa.
- Se o som demorar mais de 6 segundos a chegar, lê a voz do dispositivo. Uma chamada ou outra app a tocar param a leitura.
- É a app que os guarda e toca, e não o service worker: o Safari pede o som aos bocados, e o service worker teria de saber responder assim.
- O APK traz os sons lá dentro e cresce cerca de 25 MB por nível. Quando houver mais níveis, volta-se a decidir.

## ADR-028 — Ler e escrever textos já no A2

2026-12-27. O currículo do A2 pede ler anúncios e receitas e escrever 40 a 60 palavras, mas o brief e o ADR-021 só punham esses exercícios no B1. O dono do produto aprovou antecipá-los. **Decisão:**

- **Ler** (`reading`): um texto curto e perguntas de escolha, corrigidas como as de ouvir. A tradução e o som só aparecem depois de responder, porque ali se treina a leitura. Pode entrar em lições, testes, exames e na revisão diária.
- **Escrever** (`freeWriting`): a app não corrige. Conta as palavras, mostra um exemplo e uma lista para a pessoa comparar, e deixa-a voltar ao texto. Não conta para a nota, não volta como erro e não mexe na memória das palavras: marcar tudo como certo ou errado seria inventar. Por isso não entra em testes nem em exames, e o validador não o conta como prática de uma palavra.
- O texto fica no dispositivo só enquanto o exercício está no ecrã, como o rascunho do ADR-022. «Reportar erro» nunca o leva.
- O tempo a escrever conta como estudo até 15 minutos; nos outros passos, o limite continua a ser 3.

## ADR-029 — Um sinal em falta que dá outra palavra

2026-12-27. _Fata_ em vez de _fată_ conta como «quase certo» (ADR-013), mas quer dizer «a rapariga». No A2 estes pares são muitos mais. **Decisão:** continua a contar como acerto, porque a pessoa pode só não ter o sinal no teclado, e a app passa a dizer o que ficou escrito: outra forma da mesma palavra, e qual, ou outra palavra, e o que significa. Descobre-o nas palavras e formas que o próprio conteúdo declara, só com as que a pessoa já encontrou. Não há nenhuma regra do romeno no código. **Consequência:** um par que o curso não ensina, como _roman_ e _român_, continua sem aviso.

## ADR-030 — Formas novas de palavras antigas

2026-12-27. O A2 ensina o particípio, o conjuntivo, o imperativo e o genitivo-dativo de palavras do A1. **Decisão:**

- Uma unidade pode ter `newForms`, no `unit.json`: a palavra antiga, as formas e as marcas. Aparecem num passo `forms`, ao lado da palavra que já se conhece.
- A palavra continua a ser a mesma: o mesmo id, o mesmo histórico na revisão. Mudar a unidade antiga mostrava a forma cedo demais.
- A ficha, a procura e o aviso do ADR-029 só usam a forma depois desse passo. O validador também só a conta como ensinada a partir daí, e exige que se pratique.
- Em «Palavras», com mais de um nível começado, escolhe-se primeiro o nível e depois a unidade: há uma unidade 1 em cada nível.
