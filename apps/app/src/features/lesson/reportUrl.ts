/** Formulário `.github/ISSUE_TEMPLATE/erro-conteudo.yml`; `item` e `texto` são ids dos campos. */
const NEW_ISSUE = 'https://github.com/Empolyan/ponte/issues/new';

/** Issue pré-preenchido só com o exercício: nada sobre a pessoa, a resposta ou o dispositivo. */
export function reportUrl({ id, title, text }: { id: string; title: string; text: string }) {
  const params = new URLSearchParams({
    template: 'erro-conteudo.yml',
    title,
    item: id,
    texto: text,
  });
  return `${NEW_ISSUE}?${params.toString()}`;
}
