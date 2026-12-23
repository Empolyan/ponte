# Progresso

| Fase | Tema                       | Estado      |
| ---- | -------------------------- | ----------- |
| 0    | Fundações                  | Aprovada    |
| 1    | Currículo e guia           | Aprovada    |
| 2    | Design                     | Em curso    |
| 3    | Fatia vertical (unidade 1) | Por começar |
| 4    | A1 completo                | Por começar |
| 5    | Áudio                      | Por começar |
| 6    | A2 completo                | Por começar |
| 7    | B1 completo                | Por começar |
| 8    | B2 completo                | Por começar |
| 9    | Polimento final            | Por começar |

## Fase 2 — Design (à espera da escolha da direção)

**Feito**

- Três direções com os mesmos seis ecrãs e textos: Ponto, Linha e Palavra. Estão em `design/`, com o pedido em `design/PEDIDO.md`.

**Falta**

- [ ] O dono do produto escolhe uma direção. Só depois se muda a app.
- [ ] Sistema de design, navegação e ecrãs base com dados de exemplo.

**Como testar**

1. Abre `design/index.html` e compara as três.
2. Experimenta cada uma: em «Escolhe o artigo certo», responde bem e mal; em «Escreve em romeno», usa as teclas ă â î ș ț.
3. Muda para o tema escuro.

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
