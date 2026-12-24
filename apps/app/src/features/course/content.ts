import registryData from '@ponte/content/registry.json';
import { coursePath, courseSchema, registrySchema, type Course } from '@ponte/core';

// Cada curso fica no seu próprio ficheiro e só é carregado quando é preciso.
const courseFiles = import.meta.glob<unknown>(
  '../../../../../packages/content/courses/*/*/course.json',
  { import: 'default' },
);

export async function loadCourses(): Promise<Course[]> {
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
