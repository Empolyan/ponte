# Ponte

App gratuita (PWA, uso não comercial) para aprender romeno até ao B2 com explicações em português de Portugal. A arquitetura suporta outros pares de línguas.

**No início de cada sessão:** lê este ficheiro e `docs/PROGRESS.md`. A fonte de verdade é `docs/BRIEF.md`; as alterações no topo desse ficheiro têm prioridade.

## Comandos

- `pnpm dev`: app em http://localhost:5173/ponte/
- `pnpm check`: lint, formatação, tipos, testes e conteúdo
- `pnpm test:e2e`: build + Playwright com axe (mobile e desktop)
- `pnpm validate:content`: só o conteúdo
- `pnpm answers <pasta da unidade>`: todas as respostas que a app aceita, para as rever uma a uma
- `pnpm audio ro packages/content/courses/ro/pt-PT/a1`: gera o áudio que falta (ver `docs/AUDIO.md`)
- `pnpm audio:fetch`: descarrega os sons já publicados; sem eles, a app usa a voz do dispositivo
- `pnpm audit:privacy`: segredos e dados pessoais nos ficheiros e no histórico (corre também antes de cada push)
- `pnpm --filter @ponte/app i18n:extract`: atualiza o catálogo de traduções
- `pnpm --filter @ponte/app build:android`: prepara a web para o APK, que é compilado no CI (`android.yml`)
- `pnpm --filter @ponte/tools android:icons`: ícone e ecrã de arranque do Android
- `pnpm --filter @ponte/app icons`: gera os ícones a partir de `public/icon.svg`

## Onde está cada coisa

- `apps/app`: React. `src/routes` (ecrãs), `src/features` (funcionalidades), `src/components` (base), `src/design/theme.css` (tokens; componentes à vista em `/design`), `src/storage` (guardar no dispositivo), `src/i18n`
- `packages/core/src/schemas`: esquemas Zod, o contrato entre app, conteúdo e ferramentas
- `packages/content`: `demo/` (dados de exemplo, ADR-009), `registry.json`, `languages/<alvo>.json`, `courses/<alvo>/<origem>/`
- `packages/ui-locales/locales/<língua>`: textos da interface (`messages.po`) e do manifest
- `tools/src`: validador de conteúdo e auditoria de privacidade
- `docs`: BRIEF, PROGRESS, DECISIONS (ADR), CURRICULUM, CONTENT_GUIDE, CONTRIBUTING, ADDING_A_LANGUAGE
- `.claude/agents`: equipa de agentes (regras na secção 12 do brief)

## Convenções

- Textos para o dono do produto e documentação: português de Portugal. Identificadores no código: inglês.
- Nenhum texto visível no código da app: `i18n._('area.chave')` + catálogo. O ESLint bloqueia texto solto em JSX.
- Nada específico de uma língua fora de `packages/content/languages` ou de plug-ins em `packages/core`.
- Texto do curso leva sempre `lang`.
- Ids de conteúdo nunca mudam nem são reutilizados.
- Romeno com ș/ț de vírgula, nunca cedilha.
- Versões das dependências no `catalog` de `pnpm-workspace.yaml`. TypeScript fica em 6.0 (ADR-001).
- Uma branch por fase, Conventional Commits e PR para `main`. Só entra com o CI verde.
- Commits só com o utilizador do GitHub e o email noreply. Nunca dados pessoais nem caminhos do computador.
- Custo zero: nada pago.

## Estado

Fases 0 a 5 aprovadas: o A1 está completo e publicado, com áudio. Fase 6 (A2): entrega 1 (unidades 1 a 3) pronta, por aprovar e publicar. Detalhes em `docs/PROGRESS.md`.
