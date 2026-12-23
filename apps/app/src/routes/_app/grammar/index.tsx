import { createFileRoute } from '@tanstack/react-router';
import { GrammarScreen } from '../../../features/grammar/GrammarScreen.tsx';

export const Route = createFileRoute('/_app/grammar/')({ component: GrammarScreen });
