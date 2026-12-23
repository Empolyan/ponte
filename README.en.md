# Ponte

[Português](README.md) · **English**

A free app to learn Romanian from scratch to B2, with every explanation in **European Portuguese**. It runs on phones and computers, with no account, no ads and no internet connection needed.

👉 **[Open the app](https://empolyan.github.io/ponte/)**

> Work in progress. The technical foundations are in place; the course has no lessons yet. See the [project status](docs/PROGRESS.md) (in Portuguese).

The architecture separates the interface language, the language of explanations and the language being learned, so new pairs can be added as content packages. See [ADDING_A_LANGUAGE](docs/ADDING_A_LANGUAGE.md).

## Development

You need Node 22.19 or later and pnpm 12.

```sh
pnpm install
pnpm dev        # http://localhost:5173/ponte/
pnpm check      # lint, formatting, types, tests and content
pnpm test:e2e   # browser tests
```

## Licences

Source available for **noncommercial** use:

- Code: [PolyForm Noncommercial 1.0.0](LICENSE)
- Course content (`packages/content`): [CC BY-NC-SA 4.0](packages/content/LICENSE)
