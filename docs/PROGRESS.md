# Progresso

| Fase | Tema                       | Estado      |
| ---- | -------------------------- | ----------- |
| 0    | Fundações                  | Aprovada    |
| 1    | Currículo e guia           | Aprovada    |
| 2    | Design                     | Aprovada    |
| 3    | Fatia vertical (unidade 1) | Por aprovar |
| 4    | A1 completo                | Por começar |
| 5    | Áudio                      | Por começar |
| 6    | A2 completo                | Por começar |
| 7    | B1 completo                | Por começar |
| 8    | B2 completo                | Por começar |
| 9    | Polimento final            | Por começar |

## Fase 3 — Fatia vertical (à espera de aprovação)

**Feito**

- Unidade 1 do A1, «Bună!»: 24 palavras, 4 lições, 3 notas, 3 diálogos, 71 exercícios, revisão e teste. Revista em duas passagens (`content-audit/a1-u01.md`).
- Motor de lições: os dez tipos de exercício do A1, «quase certo» com o sinal que falta, repetição dos errados, retoma a meio e progresso guardado (ADR-011, 013 e 014).
- App ligada à unidade e ao progresso verdadeiros. Os dados de exemplo só servem o ecrã `/design`.
- Validador: palavras por ensinar, marcas, alternativas e marcação de texto.
- APK Android compilado no CI e guardado como artefacto (ADR-012).
- Unidade feita do princípio ao fim pelo `tester`, com os erros corrigidos.

**Falta**

- [ ] Aprovação do dono do produto. Só depois começa a Fase 4.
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
