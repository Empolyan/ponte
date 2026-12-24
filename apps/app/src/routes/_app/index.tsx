import { createFileRoute } from '@tanstack/react-router';
import { HomeScreen } from '../../features/start/HomeScreen.tsx';

export const Route = createFileRoute('/_app/')({ component: HomeScreen });
