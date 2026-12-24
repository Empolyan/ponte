/** Formulário `.github/ISSUE_TEMPLATE/erro-conteudo.yml`; `item` e `texto` são ids dos campos. */
const NEW_ISSUE = 'https://github.com/Empolyan/ponte/issues/new';
/** O GitHub recusa endereços muito longos. O id chega para encontrar o resto. */
const MAX_TEXT = 1500;

/** Issue pré-preenchido só com o passo: nada sobre a pessoa, a resposta ou o dispositivo. */
export function reportUrl({ id, title, text }: { id: string; title: string; text: string }) {
  const params = new URLSearchParams({
    template: 'erro-conteudo.yml',
    title,
    item: id,
    texto: text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text,
  });
  return `${NEW_ISSUE}?${params.toString()}`;
}
