# Guia de conteúdo

Regras para quem escreve e revê o curso. Não há revisor humano: em caso de dúvida, confirma ou troca a palavra.

Neste documento, o romeno aparece em _itálico_. No curso usa-se outra marcação, explicada na secção 5.

## 1. Tom

Falamos com um adulto que estuda sozinho, ao fim do dia, no telemóvel. Amigável, direto, sem infantilizar.

- Trata o aluno por **tu**: «Repara no artigo», «Experimenta outra vez».
- Explica o porquê numa ou duas frases. Se precisares de mais, divide.
- Quando a resposta falha, diz o que está certo e porquê. Sem culpa, sem exclamações em série, sem emojis.
- Usa o nome gramatical quando ajuda, com uma explicação simples na primeira vez.

| Evita                                      | Prefere                                                                    |
| ------------------------------------------ | -------------------------------------------------------------------------- |
| «Ups! Quase lá, campeão!»                  | «_Casă_ é feminino, por isso leva _o_: _o casă_.»                          |
| «O artigo definido é enclítico em romeno.» | «Em romeno, o artigo definido cola-se ao fim da palavra: _casă_ → _casa_.» |

## 2. Português de Portugal

Ortografia do Acordo de 1990, tal como usada em Portugal.

| Nunca                    | Sempre                        |
| ------------------------ | ----------------------------- |
| estou fazendo            | estou a fazer                 |
| ônibus, trem             | autocarro, comboio            |
| celular, tela            | telemóvel, ecrã               |
| café da manhã, banheiro  | pequeno-almoço, casa de banho |
| geladeira, moça          | frigorífico, rapariga         |
| me chamo Ana (a começar) | chamo-me Ana                  |

- _Tu_ em romeno traduz-se por **tu**.
- _Voi_ traduz-se por **vocês**, com o verbo na 3.ª pessoa do plural. Nunca «vós».
- _Dumneavoastră_ traduz-se por **o senhor / a senhora**, ou pelo verbo na 3.ª pessoa sem pronome. Evita «você», que em Portugal pode soar brusco. Para várias pessoas: **os senhores / as senhoras**.
- A tradução deve soar natural em português. Se for muito diferente do romeno, acrescenta uma nota com o sentido literal.

## 3. Romeno

- **ș e ț com vírgula**, nunca com cedilha. O validador bloqueia as cedilhas.
- **â** no interior da palavra (_român_, _când_); **î** no início e no fim (_înțeleg_, _a coborî_). O _î_ mantém-se depois de um prefixo: _neînțeles_, _a reîncepe_. O mesmo nas palavras compostas: _bineînțeles_.
- **sunt, suntem, sunteți**, nunca _sînt_.
- No A1–A2, só construções frequentes e neutras. No B1–B2, o que um nativo diria no dia a dia. O que for formal, familiar ou regional leva uma nota `register`.
- Omite o pronome sujeito quando um nativo o omitiria: _Sunt acasă_, e não sempre _Eu sunt acasă_.
- Nomes e lugares variados: Roménia, Portugal, cidade e campo, todas as idades e profissões.

### Confirmar com fontes

Sem certeza absoluta de um género, plural ou conjugação, consulta o [dexonline.ro](https://dexonline.ro) e regista o endereço em `sources`. Regista só páginas que abriste mesmo. Se a dúvida continuar, troca a palavra.

Para a sílaba forte, abre `https://dexonline.ro/definitie/<palavra>/json`: o apóstrofo vem antes da vogal forte (_prof'esor_). A página normal perde essa marca quando é lida como texto.

### Escrever a pronúncia

As indicações entre « » leem-se à portuguesa, com sílabas separadas por hífen e a forte em maiúsculas: «prô-FÊ-sôr». A mesma escrita vale em todo o curso:

- **«ê» e «ô» sempre**, mesmo sem força. Um português leria «pru-fe-sôr»; em romeno, estas vogais não se fecham nem se engolem.
- **«a» é sempre aberto**, também no fim. O som do «a» final de «casa» escreve-se com a letra romena: «NU-măr», «QUIÁ-mă».
- **«ea» e «oa»** ficam juntos, numa só sílaba, com o som ensinado na unidade 1: «prô-fê-SOA-ră».
- **«ă» e «â»** têm aqui o som romeno, ensinado na unidade 1: «rô-mâ-NI-a». Um português lê o «â» como em «câmara»: na mesma nota, lembra-lhe que soa como o «e» de «de».
- **«tch», «dj», «ch», «ts», «z»** como em «tchau», «jazz», «chá», «tsunami» e «zebra». Entre vogais, um «s» de «sol» fica no início da sílaba: «li-sa-BÔ-na».
- **«m» e «n»** no fim da sílaba ouvem-se mesmo e não tornam a vogal nasal. Diz-o ao aluno sempre que a leitura portuguesa engane: «um», «também», «som».

Só se escreve a pronúncia quando surpreende um português, no máximo uma vez por palavra.

## 4. Vocabulário

- Escolhe palavras frequentes e úteis para os objetivos da unidade.
- Primeiro a tradução mais comum; as outras só se forem precisas.
- Cada palavra tem pelo menos um exemplo curto, que só usa palavras e gramática já dadas, além da própria.
- Notas `falseFriend` só para semelhanças reais. Exemplo: _cald_ significa «quente», não «caldo».

```json
{
  "id": "a1-u05.v.casa",
  "target": "casă",
  "translations": ["casa"],
  "partOfSpeech": "noun",
  "gender": "feminine",
  "forms": { "plural": "case", "definite": "casa" },
  "missingForms": [],
  "examples": [{ "target": "Am o casă.", "source": "Tenho uma casa." }],
  "notes": [],
  "sources": []
}
```

### Formas novas de palavras já ensinadas

Quando uma unidade ensina uma forma nova de uma palavra antiga (o particípio de _a lucra_), a palavra não se repete. A forma entra em `newForms`, no `unit.json`, e aparece num passo `forms`, até 6 de cada vez, logo a seguir à nota que a explica:

```json
{
  "id": "a2-u03.f.a-lucra",
  "item": "a1-u06.v.a-lucra",
  "forms": { "participle": "lucrat" },
  "marks": { "participle": "lucr[at]" },
  "examples": [{ "target": "Am lucrat ieri.", "source": "Trabalhei ontem." }]
}
```

Só conta como ensinada depois desse passo. Cada uma pratica-se em pelo menos um exercício fora do teste, com a palavra antiga em `trains`. As palavras novas da unidade trazem logo todas as formas que a unidade ensina, em `forms`.

## 5. Gramática

Uma nota ensina **uma** ideia, por esta ordem:

1. `summary`: a regra numa frase.
2. `explanation`: como funciona, em parágrafos curtos.
3. `comparison`: o que é igual ao português e o que muda.
4. `tables`: só quando a tabela ajuda.
5. `examples`: frases que o aluno pode usar.
6. `commonMistakes`: erros que um português faria mesmo.

Na lição, a app mostra o título, o `summary`, as tabelas, os exemplos e os erros típicos. A `explanation` e a `comparison` ficam fechadas e abrem com um toque; na área Gramática está tudo à vista. Por isso:

- o resumo e as tabelas têm de bastar para fazer os exercícios que vêm a seguir;
- a explicação tem quatro parágrafos curtos, no máximo.

Exemplo de erro típico: _Am 20 ani_ → _Am 20 **de** ani_. De 20 a 100, o romeno põe _de_ entre o número e o substantivo. Acima de 100, contam os dois últimos algarismos: há _de_ se forem 00 ou de 20 a 99 (_120 **de** ani_), mas não de 01 a 19 (_101 ani, 119 ani_).

Os exemplos e as tabelas usam só palavras já dadas. Se a nota precisa de uma palavra que vem mais à frente na mesma unidade, ou se troca a palavra, ou se muda a nota de sítio.

Construções úteis ainda não ensinadas podem aparecer como **expressão fixa**, sem análise. Assinala-o no texto: «Por agora, aprende a frase inteira.»

Marcação permitida nas explicações, títulos de notas e tabelas: `**negrito**`, `*itálico*` e `[[texto em romeno]]`. No curso, o romeno vai sempre dentro de `[[ ]]`, para receber a pronúncia certa. Uma palavra romena curta que também existe em português (_o, de, ou, ele, este, e_) lê-se como gralha no meio da frase: põe-lhe aspas, `«[[o]]»`, ou muda a frase. Vale também nas tabelas e nas legendas. O mesmo para letras: «o «o» passa a «oa»».

Nas palavras em destaque, `[ ]` marca o que muda: `[o] cas[ă]`, `cas[e]`, `cas[a]`. Marca-se só o artigo e a terminação, mesmo quando o meio da palavra também muda: `frat[e]`, `fraț[i]`, `frate[le]`; `sor[ă]`, `suror[i]`, `sor[a]`. Se quase tudo ficar marcado, a cor deixa de ensinar. A mudança no meio explica-se numa nota, quando surpreende. Nos títulos das unidades marca-se só o artigo: `[O] familie`. Nas palavras, as marcas vão no campo `marks`, com as chaves `target` ou o nome da forma:

```json
"marks": { "target": "cas[ă]", "plural": "cas[e]", "definite": "cas[a]" }
```

## 6. Exercícios

- Cada exercício treina o que declara em `trains`, e esses itens já foram apresentados num passo anterior. Uma palavra só entra em `trains` se estiver mesmo no exercício: _Suntem din Cluj_ não treina _noi_.
- Cada palavra pratica-se em pelo menos dois exercícios fora do teste. Sempre que possível, o aluno escreve-a pelo menos uma vez (tradução para romeno, banco de palavras, lacuna).
- Começa por reconhecer (escolher, associar), passa a completar e só depois a produzir (traduzir, ditado).
- **Aceita todas as respostas certas razoáveis.** «Estou em casa» → _Sunt acasă_ e _Eu sunt acasă_.
- Para juntar variantes numa só linha, usa parênteses: `(Eu )chamo-me Rita.` vale com e sem «Eu»; `Como (se chama|é que se chama)( o senhor| a senhora|)?` escolhe entre várias. Não há parênteses dentro de parênteses. A primeira resposta é a que a app mostra, por isso escreve-se sem variantes. Lê todas as combinações: nenhuma pode ser errada.
- Num ditado escreve-se o que se ouve: em `alternatives` só entram outras grafias do mesmo som, como os algarismos, e nunca outra palavra (_e_ por _este_).
- Não listes respostas sem diacríticos (_Sunt acasa_). O motor de exercícios trata-as como «quase certo».
- **As erradas têm de ser mesmo erradas.** Em «Ea ___ studentă», com _este_ como resposta, _e_ não pode ser alternativa errada, porque também está certo. _Sunt_ e _ești_ podem.
- As alternativas erradas devem ser erros plausíveis, não absurdos.
- Não repitas a mesma frase em exercícios seguidos.
- Um exemplo não pode ser a frase que um dos dois exercícios seguintes manda escrever ou montar: o aluno copia-a em vez de se lembrar. Reconhecê-la, pode: é um bom primeiro passo.
- `explanation` diz porque é que a resposta é aquela, em uma ou duas frases. Se há mais do que uma coisa a falhar (o verbo e o género, por exemplo), fala de todas.

Um exercício não pode contradizer o resto do curso. Se o curso traduz «filha» por _fată_, essa resposta tem de ser aceite em todo o lado, e _fată_ não pode ser a alternativa errada. O validador confirma-o. Quando a tradução depende da situação, põe o contexto no enunciado, entre parênteses: «Boa noite! (à chegada)».

Todas as palavras romenas dos exercícios, exemplos e diálogos têm de já ter sido ensinadas. As exceções são nomes próprios e expressões fixas ainda por explicar: declara-as em `extraWords`, no `unit.json`. O validador recusa as outras, menos nestes casos:

- respostas aceites além da primeira, porque só o aluno as escreve;
- alternativas erradas parecidas com uma palavra já ensinada (`casăle`, `Ma`);
- formas e sons que uma nota de gramática já mostrou (`[[ghe]]`), mas só dentro de explicações.

### Textos para ler e escrever (a partir do A2)

- **`reading`**: um texto de 30 a 70 palavras no A2 (anúncio, mensagem, publicação, receita), dividido em parágrafos com tradução, e 2 a 4 perguntas. O `title` está em português e diz que texto é. As perguntas obrigam a ler o texto, e não se respondem só com o que se sabe do mundo. As opções não copiam a frase do texto palavra por palavra.
- **`freeWriting`**: o `prompt` diz a quem se escreve e o que contar, em dois ou três pontos. A `modelAnswer` só usa o que já se ensinou, fica dentro do número de palavras pedido e soa como uma pessoa a escrever. A `checklist` tem 3 a 5 pontos que o aluno consegue confirmar sozinho: «Pus o pronome antes do verbo», e não «Escrevi bem».
- Ninguém corrige um texto livre: não entra em testes nem exames e não conta como prática de uma palavra. Um por unidade chega, na última lição.

## 7. Tamanho

| Elemento             | Objetivo                              |
| -------------------- | ------------------------------------- |
| Lições por unidade   | 4 a 6, mais revisão e teste           |
| Duração da lição     | 5 a 10 minutos                        |
| Palavras por passo   | até 5                                 |
| Palavras novas/lição | até 8                                 |
| Notas de gramática   | 1 a 3 por unidade                     |
| Teste da unidade     | 10 a 15 exercícios; passa-se com 70 % |

Alterna os passos: nunca mais de dois seguidos sem o aluno fazer alguma coisa. Varia os exercícios: nunca mais de dois seguidos do mesmo tipo, nem a mesma frase em dois seguidos. O validador confirma estas regras, as palavras por lição e o tamanho do teste.

### Exame de nível

O exame de cada nível está em `<nível>/exam.json` (ADR-021). Além das regras dos exercícios, o validador exige:

- 25 a 45 exercícios que contam para a nota, só de tipos que o motor já corrige;
- cada unidade do nível em `trains` pelo menos duas vezes, sem contar a parte de falar;
- frases novas: nenhuma com quatro ou mais palavras igual a uma das unidades;
- respostas certas espalhadas por várias posições.

Uma pergunta testa uma só coisa e não depende de outra. `pnpm answers <nível>/exam.json` lista as respostas aceites.

## 8. Ids

- Formato: `<nível>-u<unidade>.<tipo>.<nome>`, só com a–z, 0–9, `-` e `.`: `a1-u01.v.buna`, `a1-u01.g.a-fi`, `a1-u01.ex.012`.
- Depois de publicado, um id nunca muda nem é reutilizado, porque o progresso dos alunos depende dele.

## 9. Revisão

1. Quem escreve corre `pnpm validate:content`.
2. O `revisor-romeno`, que nunca é quem escreveu, procura erros de romeno, de português, de respostas em falta e de progressão. `pnpm answers <pasta da unidade>` dá-lhe todas as respostas aceites, com as variantes já abertas, para as ler uma a uma.
3. O relatório fica em `docs/content-audit/<unidade>.md`.
4. Quem escreveu corrige, ou justifica com uma fonte.
5. A unidade só entra em `main` sem erros por resolver.
