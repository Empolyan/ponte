import registryData from '@ponte/content/registry.json';
import { demoSchema, languageConfigSchema, registrySchema } from '@ponte/core';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { loadCourses } from '../course/content.ts';

// Único sítio que lê os dados de exemplo (ADR-009). Nas fases 3 e 4 troca-se `loadDemo` pelas
// unidades e pelo progresso verdadeiros; os ecrãs só conhecem `useDemo`.
const demoFiles = import.meta.glob<unknown>('../../../../../packages/content/demo/*/*.json', {
  import: 'default',
});
const languageFiles = import.meta.glob<unknown>(
  '../../../../../packages/content/languages/*.json',
  { import: 'default' },
);

function loadFile(files: Record<string, () => Promise<unknown>>, suffix: string) {
  const load = Object.entries(files).find(([path]) => path.endsWith(suffix))?.[1];
  if (!load) throw new Error(`Content not found: ${suffix}`);
  return load();
}

async function loadDemo() {
  const [entry] = registrySchema.parse(registryData).courses;
  if (!entry) throw new Error('Empty registry');
  const { targetLanguage, sourceLanguage } = entry;
  const [demo, language, courses] = await Promise.all([
    loadFile(demoFiles, `/demo/${targetLanguage}/${sourceLanguage}.json`),
    loadFile(languageFiles, `/languages/${targetLanguage}.json`),
    loadCourses(),
  ]);
  const course = courses.find(({ id }) => id === entry.id);
  if (!course) throw new Error(`Course not found: ${entry.id}`);
  return { demo: demoSchema.parse(demo), language: languageConfigSchema.parse(language), course };
}

export const demoQuery = queryOptions({
  queryKey: ['demo'],
  queryFn: loadDemo,
  staleTime: Infinity,
  // O conteúdo vem do próprio dispositivo: não espera por ligação à internet.
  networkMode: 'always',
});

/** Dados de exemplo, curso e configuração da língua. A rota de raiz já os carregou. */
export const useDemo = () => useSuspenseQuery(demoQuery).data;
