import { createFileRoute } from '@tanstack/react-router';
import { LessonScreen } from '../features/lesson/LessonScreen.tsx';

export const Route = createFileRoute('/lesson')({ component: LessonScreen });
