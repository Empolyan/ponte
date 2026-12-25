# Adicionar um par de línguas (rascunho)

A app distingue três línguas:

| Língua    | O que é                 | Hoje  | Onde vive                             |
| --------- | ----------------------- | ----- | ------------------------------------- |
| Interface | Botões e menus          | pt-PT | `packages/ui-locales/locales/`        |
| Origem    | Explicações e traduções | pt-PT | `packages/content/courses/*/<origem>` |
| Alvo      | A língua que se aprende | ro    | `packages/content/languages/`         |

## 1. Configurar a língua-alvo

Se ainda não existir, cria `packages/content/languages/<alvo>.json`. O esquema é `languageConfigSchema`, em `packages/core/src/schemas/language.ts`. Declara:

- teclas especiais e caracteres proibidos;
- diacríticos aceites como «quase certo»;
- géneros, formas flexionadas e formas obrigatórias por classe gramatical;
- voz para o áudio.

Se a língua precisar de lógica que não caiba na configuração, cria um plug-in em `packages/core`. (O formato dos plug-ins será definido na Fase 3.)

## 2. Criar o curso

1. Cria `packages/content/courses/<alvo>/<origem>/course.json` (`courseSchema`).
2. Acrescenta o par a `packages/content/registry.json`.
3. Cria cada unidade em `<nível>/unit-NN/`, com `unit.json`, `vocab.json`, `grammar.json`, `dialogues.json`, `exercises.json` e `lessons.json`.
4. Acrescenta a pasta da unidade a `units`, no `course.json`.
5. Quando o nível estiver completo, cria o exame em `<nível>/exam.json` (`levelExamSchema`) e põe `hasExam: true` nesse nível, no `course.json`. O exame tem quatro partes que contam para a nota, por esta ordem: `listening`, `reading`, `vocabularyGrammar` e `writing`. Pode ter no fim uma quinta, `speaking`, que não conta.

Os textos de explicação aceitam `**negrito**`, `*itálico*` e `[[texto na língua-alvo]]`.

## 3. Traduzir a interface (se for uma língua nova)

1. Acrescenta a língua a `locales`, em `apps/app/lingui.config.ts`, e a `catalogs`, em `apps/app/src/i18n/index.ts`.
2. Corre `pnpm --filter @ponte/app i18n:extract` e traduz o `messages.po` criado.

## 4. Validar

Corre `pnpm check`. O validador indica o ficheiro e o que corrigir.

## Exemplos

- **pt-PT → it:** `languages/it.json` + `courses/it/pt-PT/`. A interface já existe.
- **en → ro:** `courses/ro/en/` + interface em inglês. A configuração do romeno já existe.
