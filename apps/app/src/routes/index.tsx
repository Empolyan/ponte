import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useLingui } from '@lingui/react';
import { coursesQuery } from '../features/course/content.ts';
import { CourseOverview } from '../features/course/CourseOverview.tsx';

export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.query({ ...coursesQuery, staleTime: 'static' }),
  pendingComponent: Pending,
  component: HomeScreen,
});

function Pending() {
  const { i18n } = useLingui();
  return <p role="status">{i18n._('home.loading')}</p>;
}

function HomeScreen() {
  const { data: courses } = useSuspenseQuery(coursesQuery);
  return (
    <div className="flex flex-col gap-12">
      {courses.map((course) => (
        <CourseOverview key={course.id} course={course} />
      ))}
    </div>
  );
}
