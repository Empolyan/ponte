export interface Finding {
  rule: string;
  line: number;
  excerpt: string;
}

const RULES: { rule: string; pattern: RegExp; allow?: RegExp }[] = [
  { rule: 'chave privada', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { rule: 'token do GitHub', pattern: /\b(?:gh[pousr]_\w{30,}|github_pat_\w{30,})/g },
  { rule: 'chave da AWS', pattern: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g },
  { rule: 'chave da Google', pattern: /\bAIza[\w-]{35}/g },
  { rule: 'chave de API', pattern: /\bsk-[\w-]{20,}/g },
  { rule: 'token do Slack', pattern: /\bxox[abprs]-[\w-]{10,}/g },
  { rule: 'JWT', pattern: /\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]+/g },
  {
    rule: 'segredo em texto',
    pattern:
      /\b(?:password|passwd|secret|api_?key|access_?token)["']?\s*[:=]\s*["'][^"'\s]{8,}["']/gi,
  },
  {
    rule: 'email',
    pattern: /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi,
    // Endereços públicos: o autor de uma biblioteca (pnpm-lock.yaml) e a assinatura do Dependabot.
    allow:
      /@users\.noreply\.github\.com$|^noreply@|@example\.(?:com|org)$|^i@izs\.me$|^support@github\.com$/i,
  },
  {
    rule: 'caminho pessoal',
    pattern: /(?:\b[a-z]:[\\/]+|\/[a-z]\/|\/)(?:users|home)[\\/]+[\w.-]+/gi,
    allow: /[/]home[/]runner$/,
  },
  { rule: 'telefone', pattern: /(?<![\w.])(?:\+351[ -]?)?9[1236]\d[ -]?\d{3}[ -]?\d{3}(?![\w.])/g },
];

/** Procura segredos e dados pessoais num texto. */
export function scanText(text: string): Finding[] {
  return text.split('\n').flatMap((content, index) =>
    RULES.flatMap(({ rule, pattern, allow }) =>
      [...content.matchAll(pattern)]
        .filter(([match]) => !allow?.test(match))
        // Mostra só o início, para o próprio relatório não expor o valor.
        .map(([match]) => ({ rule, line: index + 1, excerpt: `${match.slice(0, 6)}…` })),
    ),
  );
}
