# Progresso

| Fase | Tema                       | Estado                |
| ---- | -------------------------- | --------------------- |
| 0    | Fundações                  | À espera de aprovação |
| 1    | Currículo e guia           | Por começar           |
| 2    | Design                     | Por começar           |
| 3    | Fatia vertical (unidade 1) | Por começar           |
| 4    | A1 completo                | Por começar           |
| 5    | Áudio                      | Por começar           |
| 6    | A2 completo                | Por começar           |
| 7    | B1 completo                | Por começar           |
| 8    | B2 completo                | Por começar           |
| 9    | Polimento final            | Por começar           |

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
