import registryData from '@ponte/content/registry.json';
import { coursePath, courseSchema, registrySchema, type Course } from '@ponte/core';
import { queryOptions } from '@tanstack/react-query';

// Cada curso fica no seu próprio ficheiro e só é carregado quando é preciso.
const courseFiles = import.meta.glob<unknown>(
  '../../../../../packages/content/courses/*/*/course.json',
  { import: 'default' },
);

async function loadCourses(): Promise<Course[]> {
  const { courses } = registrySchema.parse(registryData);
  return Promise.all(
    courses.map(async (entry) => {
      const suffix = `/packages/content/${coursePath(entry)}/course.json`;
      const load = Object.entries(courseFiles).find(([path]) => path.endsWith(suffix))?.[1];
      if (!load) throw new Error(`course.json not found: ${entry.id}`);
      return courseSchema.parse(await load());
    }),
  );
}

export const coursesQuery = queryOptions({
  queryKey: ['courses'],
  queryFn: loadCourses,
  staleTime: Infinity,
  // O conteúdo vem do próprio dispositivo: não espera por ligação à internet.
  networkMode: 'always',
});
