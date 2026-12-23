# Progresso

| Fase | Tema                       | Estado      |
| ---- | -------------------------- | ----------- |
| 0    | Fundações                  | Aprovada    |
| 1    | Currículo e guia           | Em curso    |
| 2    | Design                     | Por começar |
| 3    | Fatia vertical (unidade 1) | Por começar |
| 4    | A1 completo                | Por começar |
| 5    | Áudio                      | Por começar |
| 6    | A2 completo                | Por começar |
| 7    | B1 completo                | Por começar |
| 8    | B2 completo                | Por começar |
| 9    | Polimento final            | Por começar |

## Fase 1 — Currículo e guia (em curso)

- [x] `CONTENT_GUIDE.md` escrito (falta a revisão)
- [ ] `CURRICULUM.md`, pelo agente `autor-curso`: A1 12 unidades, A2 12, B1 14, B2 14 (±1 por nível, se justificado). Inclui matriz de gramática com todos os pontos da secção 7 do brief e anexo de falsos amigos e pronúncia
- [ ] Revisão dos dois documentos pelo `revisor-romeno` e correções
- [ ] Rever os limites por unidade em `tools/src/content/validate.ts` (`UNIT_LIMITS`)
- [ ] Mostrar ao dono do produto e esperar pela aprovação

Branch: `fase-1-curriculo`. O trabalho parou à espera de um reinício da sessão, para os agentes ficarem disponíveis.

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
