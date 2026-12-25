// Outra porta quando a 4173 está ocupada por outro projeto ou worktree.
export const port = Number(process.env.PONTE_E2E_PORT ?? '4173');
/** A app com o curso de exemplo, que acaba com um exame de nível. */
export const samplePort = port + 100;

const urlOf = (at: number) => `http://localhost:${at}/ponte/`;
export const url = urlOf(port);
export const sampleUrl = urlOf(samplePort);
