# Pedido de design: três direções

Três direções visuais para o Ponte, com os mesmos ecrãs e os mesmos textos. O dono do produto escolhe uma. Só depois se implementa na app.

## O que se entrega

Cada direção é um ficheiro: `docs/design/<direção>/index.html`.

- Autónomo: CSS, JavaScript, SVG e fontes dentro do ficheiro, sem pedidos à rede.
- Fontes de licença livre (OFL), em `woff2` e base64, reduzidas a latim e latim estendido. Confirmar `ă â î ș ț Ș Ț ã õ ç á é` na própria fonte, sem letras de substituição. Máximo de 400 KB por ficheiro HTML.
- Todas as cores, tamanhos, raios, sombras e durações como variáveis CSS no topo. Temas claro e escuro completos.
- Aceita `?ecra=<id>&tema=claro|escuro&nu=1`. Com `nu=1` mostra só esse ecrã, a ocupar a janela toda, sem moldura nem texto de apresentação.
- Sem `nu`, mostra: nome da direção, ideia numa frase, botão de tema, os seis ecrãs em molduras de 390 × 844 e, no fim, a paleta, a tipografia e os componentes base (botões, cartão, campo, barra de progresso, chips, certo/errado).
- A página de apresentação também funciona num telemóvel de 360 px, sem deslocar para os lados.

## Ecrãs

| id            | Ecrã                                                       |
| ------------- | ---------------------------------------------------------- |
| `inicio`      | Percurso do A1, próxima lição, revisões, sequência de dias |
| `escolha`     | Exercício de escolha, ainda por responder                  |
| `errado`      | O mesmo exercício, respondido com erro                     |
| `escrita`     | Exercício de escrita, com teclado de diacríticos           |
| `quase`       | O mesmo exercício, «quase certo»                           |
| `vocabulario` | Ficha de uma palavra                                       |

O ecrã `escolha` é interativo: escolher uma opção, verificar e ver o resultado. O `escrita` aceita texto e as teclas de diacríticos inserem na posição do cursor.

`inicio` e `escolha` têm também de funcionar a 1280 px de largura (lição centrada, máximo de 720 px).

## Textos (usar exatamente estes)

O romeno foi escolhido do currículo. Não acrescentar romeno novo. Todo o romeno leva `lang="ro"`.

**inicio** — Romeno · A1 · 4 dias seguidos

- Destaque: «Unidade 3», _O familie_, «Uma família», «Lição 3 de 5 · 6 min», botão «Continuar»
- «12 palavras para rever», botão «Rever»
- Percurso: 1 _Bună!_ «Olá!» (concluída) · 2 _De unde ești?_ «De onde és?» (concluída) · 3 _O familie_ «Uma família» (em curso, 2 de 5) · 4 _Câți ani ai?_ «Quantos anos tens?» · 5 _Acasă_ «Em casa» · 6 _O zi obișnuită_ «Um dia normal»
- Navegação: Início · Rever · Gramática · Palavras · Progresso

**escolha** — progresso 3 de 10, botão fechar

- «Escolhe o artigo certo.» — \_\_\_ _frate_ — «um irmão»
- Opções: _un_ · _o_. Botão «Verificar»

**errado** (escolheu _o_)

- «Ainda não.» «Resposta certa: _un frate_» «_Frate_ é masculino, por isso leva _un_.» Botão «Continuar». Ligação «Reportar erro»
- Se escolher bem: «Certo.» «_Frate_ é masculino, por isso leva _un_.»

**escrita** — progresso 6 de 10

- «Escreve em romeno.» — «Tenho um irmão e uma irmã.» Campo «A tua resposta». Teclas ă â î ș ț. Botão «Verificar»

**quase** (escreveu _Am un frate si o soră._)

- «Quase certo.» «Resposta: _Am un frate și o soră._» «Falta a vírgula por baixo do _s_: _și_.» Botões «Ouvir» e «Ouvir devagar». Botão «Continuar»

**vocabulario**

- _casă_ «casa» · nome feminino · «Ouvir», «Ouvir devagar»
- Singular _o casă_ «uma casa» · Plural _case_ «casas» · Com artigo definido _casa_ «a casa»
- Exemplo: _Am o casă._ «Tenho uma casa.» · «Unidade 5» · «A aprender»

## Regras

- Adulto, calmo, focado. Sem mascotes, emojis, confetis nem pressão pela sequência de dias.
- Não imitar nenhuma marca. Evitar o que parece feito por molde: degradês roxos, fundo creme com serifa e terracota, cartões iguais empilhados, sombras em tudo.
- Contraste AA nos dois temas (4,5:1 no texto, 3:1 em letra grande e contornos de controlos), confirmado por cálculo.
- Alvos de toque de 44 px ou mais, letra em `rem`, foco visível, respeito por «reduzir movimento». Com letra a 200 % nada se perde.
- Certo, quase e errado distinguem-se por ícone e texto, além da cor.
- HTML semântico, botões reais, etiquetas nos ícones. Ícones em SVG, da mesma família, desenhados para a direção.
- Texto romeno sempre o elemento mais forte do ecrã de exercício.

## As três direções

As direções têm de diferir na estrutura, na tipografia e no modo de mostrar o percurso, não só nas cores.

1. **`ponto`: Ponto.** Os bordados das blusas romenas e os azulejos portugueses nascem da mesma grelha de quadrados. Cada unidade tem um motivo geométrico original, em SVG, que se vai preenchendo com as lições. O percurso é um painel de motivos. A mais decorativa, mas com a lição limpa.
2. **`linha`: Linha.** Uma viagem com sinalética clara. O percurso é uma linha com paragens, a letra é grande e direta, há uma cor forte e muito espaço. A mais prática e rápida de ler ao pé da rua. Não copiar o mapa ou a letra de nenhuma rede de transportes.
3. **`palavra`: Palavra.** A palavra romena é a imagem. Composição tipográfica, quase sem decoração. Uma cor marca as partes que mudam (o artigo, a terminação), e essa marca ensina gramática: _casă_ → _casa_. O percurso é um índice de livro. A mais silenciosa.
