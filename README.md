# Ponte

**Português** · [English](README.en.md)

App gratuita para aprender romeno do zero ao B2, com todas as explicações em **português de Portugal**. Funciona no telemóvel e no computador, sem conta, sem anúncios e sem internet.

👉 **[Abrir a app](https://empolyan.github.io/ponte/)**

> Em construção. A base técnica está pronta; o curso ainda não tem lições. Vê o [estado do projeto](docs/PROGRESS.md).

## Instalar no telemóvel

- **Android (Chrome):** menu ⋮ → «Adicionar ao ecrã principal» → «Instalar».
- **iPhone (Safari):** Partilhar → «Adicionar ao ecrã principal».

## Desenvolver

Precisas de Node 22.19 ou mais recente e de pnpm 12.

```sh
pnpm install
pnpm dev        # http://localhost:5173/ponte/
pnpm check      # lint, formatação, tipos, testes e conteúdo
pnpm test:e2e   # testes no browser
```

| Pasta                 | Conteúdo                             |
| --------------------- | ------------------------------------ |
| `apps/app`            | App React (PWA)                      |
| `packages/core`       | Esquemas e lógica pura               |
| `packages/content`    | Curso, em JSON                       |
| `packages/ui-locales` | Traduções da interface               |
| `tools`               | Validadores de conteúdo e auditorias |
| `docs`                | Decisões, progresso e guias          |

Queres ajudar? Lê [CONTRIBUTING](docs/CONTRIBUTING.md). Queres outra língua? Lê [ADDING_A_LANGUAGE](docs/ADDING_A_LANGUAGE.md).

## Licenças

Uso **não comercial**, com o código disponível para todos:

- Código: [PolyForm Noncommercial 1.0.0](LICENSE)
- Conteúdo do curso (`packages/content`): [CC BY-NC-SA 4.0](packages/content/LICENSE)
