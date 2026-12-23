import { createFileRoute } from '@tanstack/react-router';
import { ReviewScreen } from '../../features/review/ReviewScreen.tsx';

export const Route = createFileRoute('/_app/review')({ component: ReviewScreen });
