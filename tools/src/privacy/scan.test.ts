import { describe, expect, it } from 'vitest';
import { scanText } from './scan.ts';

// Os exemplos são montados aos bocados, para a auditoria não os apanhar neste ficheiro.
const at = '@';
const rules = (text: string) => scanText(text).map((finding) => finding.rule);

describe('scanText', () => {
  it.each([
    ['token do GitHub', `ghp_${'a'.repeat(36)}`],
    ['email', `alguem${at}mail.pt`],
    ['caminho pessoal', ['C:', 'Users', 'Alguem', 'x'].join('\\')],
    ['caminho pessoal', ['', 'home', 'alguem'].join('/')],
    ['telefone', ['912', '345', '678'].join(' ')],
    ['chave privada', ['-----BEGIN', 'PRIVATE', 'KEY-----'].join(' ')],
    ['segredo em texto', `password = "${'x'.repeat(10)}"`],
  ])('deteta %s', (rule, text) => {
    expect(rules(text)).toContain(rule);
  });

  it('aceita o email noreply, pacotes e texto normal', () => {
    expect(rules(`1+x${at}users.noreply.github.com`)).toEqual([]);
    expect(rules(`@types/node${at}22.20.8 e 123456789`)).toEqual([]);
    expect(rules('Vou para casa de comboio às 9.')).toEqual([]);
  });

  it('não mostra o valor completo no relatório', () => {
    const [finding] = scanText(`linha\nalguem${at}mail.pt`);
    expect(finding).toMatchObject({ line: 2, excerpt: 'alguem…' });
  });
});
