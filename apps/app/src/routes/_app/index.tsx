import { createFileRoute } from '@tanstack/react-router';
import { closedUnitRefs, courseQuery, unitTitleQuery } from '../../features/course/content.ts';
import { HomeScreen } from '../../features/start/HomeScreen.tsx';

export const Route = createFileRoute('/_app/')({
  loader: async ({ context: { queryClient, progress } }) => {
    const { refs } = await queryClient.query(courseQuery);
    const closed = closedUnitRefs(refs, progress.getState().progress);
    await Promise.all(closed.map((ref) => queryClient.query(unitTitleQuery(ref))));
  },
  component: HomeScreen,
});
