import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../../storage/memoryStorage.ts';
import type { StorageAdapter } from '../../storage/storageAdapter.ts';
import { renderApp } from '../../test/renderApp.tsx';
import { loadPreferences } from './preferences.ts';

const defaults = { theme: 'system', dailyGoalMinutes: 15, audioSpeed: 'normal', speaking: 'ask' };
const broken: StorageAdapter = {
  read: () => Promise.reject(new Error('blocked')),
  write: () => Promise.reject(new Error('blocked')),
  remove: () => Promise.reject(new Error('blocked')),
  update: () => Promise.reject(new Error('blocked')),
};

afterEach(() => {
  vi.useRealTimers();
  document.documentElement.removeAttribute('data-theme');
});

describe('loadPreferences', () => {
  it('troca só os valores inválidos pelos de origem', async () => {
    const load = (preferences: unknown) => loadPreferences(createMemoryStorage({ preferences }));
    expect(await load(undefined)).toEqual(defaults);
    expect(await load('estragado')).toEqual(defaults);
    expect(await load({ theme: 'dark', dailyGoalMinutes: 7, outra: 1 })).toEqual({
      ...defaults,
      theme: 'dark',
    });
  });

  it('usa os valores de origem se o armazenamento falhar ou não responder', async () => {
    expect(await loadPreferences(broken)).toEqual(defaults);
    vi.useFakeTimers();
    const loading = loadPreferences({ ...broken, read: () => new Promise(() => undefined) });
    await vi.advanceTimersByTimeAsync(1000);
    expect(await loading).toEqual(defaults);
  });
});

describe('Definições', () => {
  it('aplica e guarda as escolhas', async () => {
    const { storage } = await renderApp('/settings');
    await userEvent.click(await screen.findByRole('radio', { name: 'Escuro' }));
    await userEvent.click(screen.getByRole('radio', { name: '5' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Lenta' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(await loadPreferences(storage)).toEqual({
      theme: 'dark',
      dailyGoalMinutes: 5,
      audioSpeed: 'slow',
      speaking: 'ask',
    });
    await userEvent.click(screen.getByRole('link', { name: 'Início' }));
    expect(await screen.findByText('Hoje: 0 de 5 min')).toBeVisible();
  });

  it('funciona sem armazenamento', async () => {
    await renderApp('/settings', broken);
    await userEvent.click(await screen.findByRole('radio', { name: 'Claro' }));
    expect(screen.getByRole('radio', { name: 'Claro' })).toBeChecked();
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });
});
