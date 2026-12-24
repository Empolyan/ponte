import { dayOf, type Progress } from '@ponte/core';
import { createContext, use, useSyncExternalStore } from 'react';
import { openUnitRefs, useCourse, useUnits } from '../course/content.ts';
import { localTimeZone, type ProgressState, type ProgressStore } from './progressStore.ts';

export const ProgressContext = createContext<ProgressStore | null>(null);

export function useProgressStore(): ProgressStore {
  const store = use(ProgressContext);
  if (!store) throw new Error('Missing ProgressContext');
  return store;
}

export function useProgressState(): ProgressState {
  const { subscribe, getState } = useProgressStore();
  return useSyncExternalStore(subscribe, getState);
}
export const useProgress = (): Progress => useProgressState().progress;

/** Unidades já começadas e a seguinte, com o conteúdo. */
export function useOpenUnits() {
  const { refs } = useCourse();
  return useUnits(openUnitRefs(refs, useProgress()));
}

const onReturn = (listener: () => void) => {
  document.addEventListener('visibilitychange', listener);
  return () => {
    document.removeEventListener('visibilitychange', listener);
  };
};

/** Dia de hoje. Muda se a app ficar aberta de um dia para o outro. */
export const useToday = () =>
  useSyncExternalStore(onReturn, () => dayOf(Date.now(), localTimeZone()));

/** Os dias mudam sempre num quarto de hora certo, em qualquer fuso. */
const QUARTER = 900_000;

/** Instante atual, arredondado para baixo: o que só depende do dia não precisa de estar a mudar. */
export const currentQuarter = () => Math.floor(Date.now() / QUARTER) * QUARTER;
export const useNow = () => useSyncExternalStore(onReturn, currentQuarter);
