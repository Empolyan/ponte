# Progresso

| Fase | Tema                       | Estado      |
| ---- | -------------------------- | ----------- |
| 0    | Fundações                  | Aprovada    |
| 1    | Currículo e guia           | Aprovada    |
| 2    | Design                     | Aprovada    |
| 3    | Fatia vertical (unidade 1) | Aprovada    |
| 4    | A1 completo                | Aprovada    |
| 5    | Áudio                      | Aprovada    |
| 6    | A2 completo                | Em curso    |
| 7    | B1 completo                | Por começar |
| 8    | B2 completo                | Por começar |
| 9    | Polimento final            | Por começar |

## Fase 6 — A2 completo (em curso)

12 unidades, 72 lições, cerca de 460 palavras, 36 notas de gramática e o exame, como está no [currículo](CURRICULUM.md).

O dono aprovou este plano a 27/12/2026, incluindo as duas propostas: ler e escrever textos curtos já no A2, e avisar quando um sinal muda a palavra.

| Entrega | Conteúdo                                                                        | Estado      |
| ------- | ------------------------------------------------------------------------------- | ----------- |
| 1       | Preparar a app para um segundo nível; unidades 1 a 3 (rotina, família, passado) | Por aprovar |
| 2       | Unidades 4 a 6 (férias, planos, tempo)                                          | Por começar |
| 3       | Unidades 7 a 9 (médico, cozinha, compras)                                       | Por começar |
| 4       | Unidades 10 a 12 (casa, aniversários, trabalho) e exame do A2                   | Por começar |

Cada entrega segue o caminho do A1: escrever por ordem, duas leituras por revisores diferentes, teste como aluno, sons com o acento verificado, e publicação só com o sim do dono.

### Entrega 1 (por aprovar)

Está pronta neste computador, com todas as verificações a passar. Ainda não foi publicada.

Para publicar, com o sim do dono: a Release `audio-ro-a2-401db265` com os sons, e depois o PR da branch `fase-6-a2`.

**Feito**

- Unidades 1 a 3 do A2: «În fiecare dimineață», «Ai mei» e «Ce ai făcut ieri?». São 114 palavras, 34 formas novas de palavras do A1, 18 lições, 9 notas, 12 diálogos e 298 exercícios, com revisão e teste em cada uma. Dois revisores leram cada unidade, um depois do outro (`content-audit/a2-u01.md` a `a2-u03.md`).
- Todos os sons das três unidades: 945 ficheiros, 10,6 MB. O acento foi comparado com o dexonline: a voz errava em 31 palavras, que ficaram corrigidas, e _weekend_ lê-se agora à inglesa.
- **Formas novas de palavras antigas:** a unidade 3 junta _lucrat_ à palavra _a lucra_, que é do A1. A ficha só mostra a forma depois de a pessoa a aprender (ADR-030).
- **Ler e escrever textos curtos:** textos com perguntas e, no fim de cada unidade, um texto para escrever. A app não o corrige: mostra um exemplo e uma lista para comparar (ADR-028).
- **Sinais que mudam a palavra:** _fata_ em vez de _fată_ continua a contar como acerto, mas a app diz que ficou escrita outra forma, e qual (ADR-029).
- **Dois níveis:** em «Palavras» escolhe-se primeiro o nível e depois a unidade. As fichas e a gramática dizem «A2 · Unidade 1».
- **Tabelas de verbos:** escrever _eu am lucrat_ numa linha que já diz _eu_ passa a contar como certo, em todo o curso.
- Corrigido: quem acabava tudo o que há do A2 sem ter feito o exame do A1 deixava de ver o A2 no Início. E um link para uma lição nova, aberto na versão antiga da app, passa a oferecer a atualização.
- **Arranque:** com 24 unidades começadas, a app abre em 1,2 a 1,5 s num telemóvel lento simulado. Não foi preciso mexer.
- Cada unidade feita do princípio ao fim pelo `tester`, como aluno, com os reparos importantes corrigidos.

**Como testar** (depois de publicada)

1. Se ainda não acabaste o A1, abre diretamente `/ponte/lesson/a2-u01.l1` (ou `a2-u02.l1`, `a2-u03.l1`).
2. Na unidade 1, lê a nota das vogais que mudam (lição 3). É a mais difícil das nove: percebe-se?
3. Na unidade 1, faz a lição 6. No fim, escreve o texto e toca em «Comparar». A lista ajuda-te a encontrar erros teus?
4. Numa tradução para romeno, escreve uma palavra sem o sinal, como _oglinda_ em vez de _oglindă_. A app deve dizer que também existe, e o que é.
5. Na unidade 3, faz a lição 2. O passo com seis verbos é comprido de mais?
6. Depois, em «Palavras», procura «lucra»: a ficha deve mostrar o particípio.
7. Ouve um diálogo de cada unidade, normal e devagar.

**Limites conhecidos**

- Nunca se testou num telemóvel real com o teclado aberto, num iPhone, num APK instalado nem com leitor de ecrã.
- O aviso do sinal só conhece as palavras do curso: _roman_ em vez de _român_ continua sem aviso.
- Uma resposta certa diferente da principal só se ouve com a voz do dispositivo.
- Ninguém ouviu ainda os sons do A2: só se comparou o acento.
- Se recarregares a página enquanto comparas o teu texto com o exemplo, a lição segue em frente e o texto perde-se.

**Currículo**

- 10 das 220 palavras-chave do A2 já foram ensinadas no A1 (_a cumpăra, a termina, a pleca, a ajunge, a aștepta, ocupat, concert, zahăr, mesaj, program_). Passam a revisão e dão lugar a outras.
- A unidade 11 é a mais densa: três notas difíceis e 40 palavras. Se não couber em seis lições, tiram-se palavras e não prática.

## Fase 5 — Áudio (aprovada)

**O que se sabe** (confirmado a 2026-12-26)

- A voz `ro_RO-mihai-medium` é CC0: pode usar-se e publicar-se sem pedir licença. Vai na mesma para os créditos ([ficha da voz](https://huggingface.co/rhasspy/piper-voices/blob/main/ro/ro_RO/mihai/medium/MODEL_CARD)). É uma só voz, de homem, e é a única em romeno no repositório do Piper.
- O Piper (`OHF-Voice/piper1-gpl`, 1.9.2) é GPL. Só corre no computador que gera os ficheiros: não entra na app.
- O A1 são 68 minutos e 24,5 MB em MP3. O curso todo deve passar dos 100 MB.

| Entrega | Conteúdo                                                                                                         | Estado   |
| ------- | ---------------------------------------------------------------------------------------------------------------- | -------- |
| 1       | Ouvir a voz: a unidade 1 e as frases mais difíceis (datas, horas, números, _copii_ e _copiii_), normal e devagar | Aprovada |
| 2       | Gerar o A1 sem repetir o que já existe, e verificar a pronúncia e os ficheiros que faltam                        | Aprovada |
| 3       | A app toca os ficheiros, guarda os das unidades abertas para usar sem internet e recorre à voz do dispositivo    | Aprovada |

**Decidido**

- MP3, porque toca em todos os telemóveis, incluindo iPhones antigos.
- O áudio só se descarrega quando a unidade abre. Quem começa não espera pelo curso inteiro.
- Se a voz não convencer na entrega 1, a fase para aí e a app continua com a voz do dispositivo.

### Entrega 3 (aprovada)

**Feito**

- A app toca os sons gravados em todo o A1, mesmo sem uma voz romena no dispositivo. Um teste mostra todos os passos do curso e confirma que nenhum botão de ouvir fica sem som.
- Os sons das unidades abertas guardam-se para usar sem internet. Em «Sobre» vê-se quantos já estão, e os créditos da voz.
- Se faltar um som, lê a voz do dispositivo, como até aqui (ADR-027).
- O site e o APK vão buscar os sons a uma Release (ADR-026).

**Como testar**

1. Abre a unidade 1, ouve um diálogo normal e devagar.
2. Em «Definições» → «Sobre», espera até os sons estarem guardados.
3. Desliga a internet e ouve outra vez.

**Limites conhecidos**

- Nunca se testou num iPhone nem num APK instalado. No iPhone, falta ver sobretudo o primeiro toque sem internet e bloquear o ecrã a meio de um diálogo.
- Uma resposta certa diferente da principal é lida pela voz do dispositivo. Sem ela, não aparece o botão de ouvir.

### Entrega 2 (aprovada)

**Feito**

- O A1 inteiro está gerado neste computador, unidades e exame: 2384 textos em 2372 ficheiros, 68 minutos, 24,5 MB. Todos abrem no browser.
- O acento das cerca de 800 palavras foi comparado com o dexonline ([AUDIO.md](AUDIO.md)). A voz errava em 69, algumas muito usadas (_bunic_, _fratele_, _soție_, _duminică_), que ficaram corrigidas. Os nomes próprios que o dicionário não tem foram vistos um a um.
- O volume é igual em todos os sons, com menos de 2 dB de diferença.
- Listas, menus e reticências leem-se com pausas, e os números concordam («două supe», «douăzeci de lei»).
- Na app: nos exercícios de escrever preços e datas por extenso, o número já não se lê duas vezes.

**Por confirmar de ouvido**

- Se a voz obedece às correções. Medindo o som, vê-se bem em algumas palavras (_fratele_, _soție_, _copii_), mas noutras a medida não chega para o garantir.
- _Ștefan_, _Filip_, _Cezar_ e _Lucia_ ficaram como a voz os diz: as fontes não concordam ou não dizem.

### Entrega 1 (aprovada)

- `pnpm audio` gera em MP3 tudo o que se ouve numa unidade. Ouvidos a unidade 1 e 21 frases difíceis: a voz serve.
- Nas amostras corrigiu-se o acento de _copii_, _taxi_, 11, 15, 17 e 18. _Taxiul_ também estava na lista, por engano: a voz já o dizia bem.

## Fase 4 — A1 completo (aprovada)

| Entrega | Conteúdo                                            | Estado               |
| ------- | --------------------------------------------------- | -------------------- |
| 1       | Unidades 2 a 4, revisão diária, exportar e importar | Aprovada e publicada |
| 2       | Unidades 5 a 7                                      | Aprovada e publicada |
| 3       | Unidades 8 a 10                                     | Aprovada e publicada |
| 4       | Unidades 11 e 12, exame de nível                    | Aprovada e publicada |

### Entrega 4 (aprovada)

**Feito**

- Unidades 11 e 12 («La restaurant», «Timp liber»): 68 palavras, 10 lições, 5 notas, 6 diálogos e 150 exercícios, com revisão e teste em cada uma. Dois revisores leram-nas, um depois do outro (`content-audit/a1-u11.md` e `a1-u12.md`).
- Exame do A1: 31 perguntas que contam (ouvir, ler, vocabulário e gramática, escrever) e 3 de falar, que não contam. Passa-se com 70 %. Dois revisores leram-no (`content-audit/a1-exame.md`). Com ele, o A1 fica completo: 12 unidades e exame.
- O resultado diz como correu cada parte, que unidades rever e o que falhou. Pode voltar a ver-se depois.
- A app abre mais depressa com muitas unidades começadas: cerca de 1,2 s em vez de 2,2 s, num telemóvel lento simulado (ADR-025).
- Corrigir uma resposta errada demora 4 a 6 vezes menos nos exercícios com muitas respostas aceites.
- O validador do conteúdo demora 2 s em vez de 50.
- Unidades e exame feitos do princípio ao fim pelo `tester`, como aluno, com os reparos importantes corrigidos.

**Como testar**

1. Se ainda não chegaste à unidade 11, abre diretamente `/ponte/lesson/a1-u11.l1` (ou `a1-u12.l1`).
2. Na unidade 11, lê a nota do artigo no plural. Percebes quando se escreve _copii_ e quando se escreve _copiii_?
3. Na unidade 12, faz a lição 5. No fim, tenta apresentar-te em voz alta com o guião.
4. O exame abre no fim da unidade 12. Faz pelo menos a parte de ouvir e a de escrever. O tempo prometido (25 min) está certo?
5. Falha algumas perguntas de propósito. No fim, as unidades sugeridas fazem sentido?
6. Abre uma dessas unidades, volta ao exame e toca em «Ver o último resultado».

**Para mais tarde**

- _La plaja_ em vez de _la plajă_ conta como «quase certo», porque só falta um sinal. Esconde um erro de artigo.
- No exame, «Agora não posso ouvir» deixa saltar uma pergunta depois de a ouvir, e o que se salta não conta como erro.
- Um só erro numa frase comprida sugere rever todas as unidades dessa frase.

### Entrega 3 (aprovada)

**Feito**

- Unidades 8 a 10 («Cu trenul la Brașov», «Cât e ceasul?», «Poftă bună!»): 100 palavras, 15 lições, 8 notas, 9 diálogos e 223 exercícios, com revisão e teste em cada uma. Dois revisores leram-nas, um depois do outro, e as mudanças posteriores tiveram outra leitura (`content-audit/a1-u08.md` a `a1-u10.md`).
- Quando uma resposta está errada, a app mostra que palavras falharam. Uma palavra a mais aparece riscada (ADR-024).
- «Não sei» corrige o que já se escreveu e só dá por perdido o que falta.
- Uma resposta comprida numa lacuna passa para a linha seguinte, e a lacuna em uso tem uma faixa azul.
- As palavras romenas curtas que se liam como português («o», «de») levam aspas, nas unidades 1 a 10.
- Unidades feitas do princípio ao fim pelo `tester`, como aluno, com os reparos importantes corrigidos.

**Como testar**

1. Se ainda não chegaste à unidade 8, abre diretamente `/ponte/lesson/a1-u08.l1` (ou `a1-u09.l1`, `a1-u10.l1`).
2. Numa tradução, muda uma só palavra da resposta certa. A app deve sublinhar essa palavra na «Resposta certa». Depois escreve uma palavra a mais: deve aparecer riscada.
3. Num exercício com várias lacunas, preenche só uma e toca em «Não sei o resto». O que escreveste deve ser corrigido à parte.
4. Na unidade 8, lê a nota «Cu trenul, mas la gară». Fica claro quando há artigo?
5. Na unidade 9, diz as horas em algarismos (8:15) e por palavras (_opt și un sfert_): deve aceitar as duas.
6. Faz o teste de uma das unidades.

### Entrega 2 (aprovada)

**Feito**

- Unidades 5 a 7 («Acasă», «O zi obișnuită», «În oraș»): 100 palavras, 15 lições, 9 notas, 9 diálogos e 223 exercícios, com revisão e teste em cada uma. Dois revisores leram-nas, um depois do outro (`content-audit/a1-u05.md` a `a1-u07.md`).
- Nos exercícios de completar, escreve-se dentro da frase: a frase e o campo ficam juntos, mesmo com o teclado aberto (ADR-022).
- A resposta escrita e ainda não verificada fica guardada se a página recarregar.
- Com várias respostas sem sinais, a app diz uma só vez que sinal falta.
- Um leitor de ecrã diz que palavra ou frase lê cada botão «Ouvir».
- A pontuação já não fica sozinha no início de uma linha, a seguir a uma lacuna.
- Mais respostas certas aceites nas unidades 1 a 3, sobretudo com outra ordem das palavras.
- Unidades feitas do princípio ao fim pelo `tester`, como aluno, com os reparos importantes corrigidos.

**Como testar**

1. Se ainda não chegaste à unidade 5, abre diretamente `/ponte/lesson/a1-u05.l1` (ou `a1-u06.l1`, `a1-u07.l1`).
2. Num exercício «Completa a frase.», escreve nas lacunas com o teclado do telemóvel aberto. Vês a frase e o que escreves ao mesmo tempo?
3. Escreve uma resposta, não toques em «Verificar» e recarrega a página: o que escreveste deve continuar lá.
4. Na unidade 6, lê a nota «Luni já é “na segunda-feira”». Percebes a diferença entre _luni_ e _lunea_?
5. Na unidade 7, lê as duas notas do artigo no fim da palavra e faz as lições 1 e 2. Consegues dizer «o parque» e «a rua»?
6. Faz o teste de uma das unidades.

### Entrega 1 (aprovada)

**Feito**

- Unidades 2 a 4 («De unde ești?», «O familie», «Câți ani ai?»): 94 palavras, 15 lições, 9 notas, 9 diálogos e 222 exercícios, com revisão e teste em cada uma. Dois revisores leram-nas, um depois do outro (`content-audit/a1-u02.md` a `a1-u04.md`). A unidade 1 foi corrigida com as mesmas regras.
- Revisão diária: cada palavra e cada nota volta no dia em que a pessoa está perto de a esquecer (ADR-015, 017 e 019).
- Percurso com várias unidades, estados «Nova», «A aprender» e «Aprendida», e previsão dos próximos dias.
- Exportar e importar o progresso, também no APK, com lembrete no máximo uma vez por mês.
- Respostas escritas: a app aceita as variantes certas, como dizer ou não o pronome (ADR-018).
- Nas lições, as notas de gramática mostram o essencial; a explicação completa abre com um toque (ADR-020).
- O Início conta os dias de estudo no total: uma pausa não tira nada.
- O progresso guardado pela versão anterior passa para a nova sem perdas.
- Validador mais exigente: ritmo das lições, prática de cada palavra, palavras por ensinar, exemplos que dão a resposta e coerência entre unidades. `pnpm answers` lista todas as respostas aceites, para se reverem uma a uma.
- Entrega feita do princípio ao fim pelo `tester`, como aluno, com os reparos corrigidos.
- Dois toques rápidos em «Verificar» ou «Continuar» já não saltam a correção, um passo nem o resumo.
- Segurança: a página só corre código da própria app, as ações do CI estão presas a um commit exato e as dependências não têm avisos (ADR-023).
- «Sobre» explica o que fica no dispositivo e o que sai dele. A política de privacidade completa continua na Fase 9.

**Falta**

- [ ] Chave de assinatura do APK (ver Fase 3).

**Provisório**

- A app calcula a duração da revisão com 40 segundos por exercício. É uma estimativa.
- Quem deixou a lição 4 da unidade 1 a meio na versão anterior recomeça-a do princípio. As respostas já dadas contam.
- _Roman_ em vez de _român_ conta como «quase certo», embora também seja uma palavra («romano»).

**Para as próximas entregas**

- Primeira utilização (objetivo diário e teste de colocação), lembretes de estudo e língua da interface.
- Motor: quando um esquema ganha um valor por omissão, quem tem uma lição a meio recomeça-a. A pista da palavra escrita devia vir em dados, e não em texto.
- App: com dezenas de unidades começadas, o filtro por unidade em «Palavras» fica comprido.
- Validador: respostas que juntam formas que não concordam, peças a mais que montam outra frase certa, palavras que o aluno nunca escreve e factos das personagens.
- Por testar: telemóvel real, iPhone, leitor de ecrã, voz romena e microfone verdadeiros, APK instalado e a partilha do ficheiro no APK.

**Como testar**

1. Abre a app no dispositivo onde fizeste a unidade 1. As lições feitas, os minutos e a nota do teste devem continuar lá.
2. Na lição 2 da unidade 2, a app pede-te para traduzires «Não sou romena.». Escreve _Nu sunt româncă_ ou _Eu nu sunt româncă_: deve aceitar as duas.
3. Na lição 3 da mesma unidade, a nota de gramática mostra só o essencial. Toca em «Ver a explicação completa»: abre o resto.
4. Toca em «Rever». A app diz quantos exercícios são e quanto tempo demoram. No fim, o Início mostra «Revisão de hoje feita».
5. Em «Palavras», filtra por «Estado» e abre uma ficha: diz em que estado está a palavra e quando volta.
6. Em «Definições», toca em «Exportar». Abre o Ponte noutro telemóvel ou browser, toca em «Importar», escolhe o ficheiro e confirma em «Juntar».
7. Falha de propósito o teste de uma unidade. A unidade seguinte deve continuar aberta.
8. Ativa o modo de avião e faz uma lição ou uma revisão.
9. Numa lição, erra de propósito e toca duas vezes seguidas em «Verificar». A correção deve ficar à vista.
10. Em «Definições», abre «Sobre o Ponte» e lê «Privacidade». Percebe-se tudo?

## Fase 3 — Fatia vertical (aprovada)

**Feito**

- Unidade 1 do A1, «Bună!»: 24 palavras, 4 lições, 3 notas, 3 diálogos, 71 exercícios, revisão e teste. Revista em duas passagens (`content-audit/a1-u01.md`).
- Motor de lições: os dez tipos de exercício do A1, «quase certo» com o sinal que falta, repetição dos errados, retoma a meio e progresso guardado (ADR-011, 013 e 014).
- App ligada à unidade e ao progresso verdadeiros. Os dados de exemplo só servem o ecrã `/design`.
- Validador: palavras por ensinar, marcas, alternativas e marcação de texto.
- APK Android compilado no CI e guardado como artefacto (ADR-012).
- Unidade feita do princípio ao fim pelo `tester`, com os erros corrigidos.

**Falta**

- [ ] Chave de assinatura do APK, criada pelo dono do produto. Sem ela, cada APK novo obriga a desinstalar o anterior e perde-se o progresso.

**Para as próximas fases**

- O validador deve exigir que os ids comecem pelo da unidade (`a1-u01.`): a app conta com isso.
- `course.json` não diz quantas unidades terá cada nível; o exame de nível ainda não está no motor; `inflection` não diz em que língua está cada rótulo.
- Lições 1 e 2: muita fonética seguida e pares repetidos. Variar mais nas próximas unidades.
- Por testar: telemóvel real com o teclado aberto, iPhone, leitor de ecrã, voz romena e microfone verdadeiros, APK instalado.

**Como testar**

1. No Início, começa a lição 1. Erra uma resposta de propósito: ela volta no fim da lição.
2. Escreve uma palavra sem um sinal (_Buna_): deve dizer «Quase certo.» e que sinal falta.
3. Fecha a meio e volta a abrir: a lição retoma no mesmo sítio.
4. Acaba as 4 lições, a revisão e o teste. Vê depois Palavras, Gramática e Progresso.
5. Ativa o modo de avião e faz uma lição.

## Fase 2 — Design (aprovada)

**Feito**

- Três direções visuais em `design/`. O dono do produto escolheu a **Palavra** (ADR-008).
- Sistema de design na app: letras, cores, temas claro e escuro, ícone e componentes. Vê-se em `/design`.
- Navegação e ecrãs: Início, lição de exemplo, Rever, Gramática, Palavras, Progresso, Definições e Sobre.
- Preferências guardadas no dispositivo: tema, objetivo diário e velocidade do áudio.
- «Ouvir» com a voz romena do dispositivo, se existir. Nunca lê romeno com outra voz.
- Romeno de exemplo revisto (`content-audit/demo.md`). App percorrida pelo `tester`, com os erros corrigidos.

**Provisório**

- Unidades, palavras, notas, revisões e progresso são dados de exemplo (ADR-009). A lição não guarda o resultado.

**Para as próximas fases**

- Fase 3: marcar a azul os artigos nas respostas escritas (as respostas ainda não têm marcas) e explicar que sinal falta, em vez de só mostrar a palavra. Guardar a lição a meio.
- Por testar: telemóvel real com o teclado aberto, iPhone, leitor de ecrã e som.

**Como testar**

1. Em `/ponte/`, toca em «Continuar». Escolhe _o_: deve aparecer «Ainda não.» e a explicação.
2. Na frase seguinte, escreve _Am un frate si o soră._ Deve aparecer «Quase certo.», com a vírgula do _ș_ em destaque.
3. Em «Palavras», procura «casa» e abre a ficha. O azul marca só o que muda.
4. Em «Definições», muda o tema e o objetivo. Fecha e volta a abrir: devem ficar.
5. Ativa o modo de avião e abre a app. Deve funcionar na mesma.

## Fase 1 — Currículo e guia (aprovada)

**Feito**

- `CURRICULUM.md`: 52 unidades (A1 12, A2 12, B1 14, B2 14), 299 lições, cerca de 2 030 palavras e 151 notas de gramática. Inclui matriz de gramática e anexo de falsos amigos e pronúncia.
- `CONTENT_GUIDE.md`: tom, português, romeno, exercícios, tamanhos e revisão.
- Revisão dos dois documentos pelo `revisor-romeno`, em duas passagens. Registo em `content-audit/curriculo.md`, com o que ficou por confirmar.
- Limite de palavras por unidade no validador: 48 (6 lições × 8 palavras).

**Para as próximas fases**

- Géneros, plurais e conjugações confirmam-se no dexonline ao escrever cada unidade.
- a2-u11 é a unidade mais densa: vigiar a carga ao escrevê-la.

**Como testar**

1. Em `CURRICULUM.md`, lê a secção 1 e a tabela-resumo de cada nível.
2. Abre duas ou três unidades ao acaso. Os objetivos «Consigo…» são coisas que gostavas de saber fazer?
3. Em `CONTENT_GUIDE.md`, lê a secção 1 (tom). É assim que queres que a app fale?

## Fase 0 — Fundações

**Feito**

- Repositório público, sete agentes, monorepo pnpm e TypeScript estrito.
- App com dois ecrãs (Início e Sobre), instalável, com tema claro/escuro e a funcionar sem internet.
- Esquemas do conteúdo para os 12 tipos de exercício e validador com testes.
- CI com publicação automática no GitHub Pages quando os testes passam.
- Auditoria de segredos e dados pessoais no CI e antes de cada push.

**Provisório**

- Cores, letra e ícone: a identidade é escolhida na Fase 2.
- Limites de palavras e exercícios por unidade: revistos com o currículo, na Fase 1.

**Como testar**

1. Abre https://empolyan.github.io/ponte/ no telemóvel. Deves ver o curso de romeno e quatro níveis «Em preparação».
2. Toca em «Sobre». Deve dizer que a app já funciona sem internet.
3. Instala: no Android, menu ⋮ → «Adicionar ao ecrã principal»; no iPhone, Partilhar → «Adicionar ao ecrã principal».
4. Ativa o modo de avião e abre a app pelo ícone. Deve abrir na mesma.
5. Muda o telemóvel entre tema claro e escuro. A app deve acompanhar.
