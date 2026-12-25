import {
  createBackup,
  emptyProgress,
  MAX_BACKUP_BYTES,
  mergeProgress,
  readProgress,
  type Progress,
} from '@ponte/core';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../../storage/memoryStorage.ts';
import type { StorageAdapter } from '../../storage/storageAdapter.ts';
import { makeUnit } from '../../test/course.ts';
import { asVersion1 } from '../../test/progress.ts';
import { renderApp } from '../../test/renderApp.tsx';
import { press } from '../../test/renderLesson.tsx';
import { DAY, study } from '../../test/study.ts';
import { languages } from '../../test/unit.ts';
import { isReminderDue } from './backupLog.ts';

const PROGRESS = 'progress:ro-pt-pt';
const NOW = Date.UTC(2026, 2, 23, 19);
const units = [1, 2, 3].map(makeUnit);
const defaults = { theme: 'system', dailyGoalMinutes: 15, audioSpeed: 'normal', speaking: 'ask' };

const studied = (lessons: string[], start: number, lessonsPerDay = 1): Progress =>
  study({
    units,
    languages,
    lessons,
    lessonsPerDay,
    start,
    days: Math.ceil(lessons.length / lessonsPerDay),
    isReviewing: false,
  });
const unit1 = ['l1', 'l2', 'l3', 'l4', 'rev', 'test'].map((id) => `t-u01.${id}`);
/** Neste dispositivo só se fez a primeira lição. */
const here = studied(['t-u01.l1'], NOW - 3 * DAY);
/** Noutro, a unidade 1 toda e uma lição da 2, até ontem, um pouco mais tarde. */
const there = studied([...unit1, 't-u02.l1'], NOW - 7 * DAY + 300_000);
const backupOf = (progress: Progress, preferences: unknown = defaults) =>
  createBackup({ progress, preferences, now: NOW - DAY });

const open = (path = '/settings', storage: StorageAdapter = storageOf(here)) =>
  renderApp(path, storage, { units, plannedUnits: 12 });
const storageOf = (progress: unknown, more = {}) =>
  createMemoryStorage({ [PROGRESS]: progress, ...more });
const saved = async (storage: StorageAdapter) => {
  const read = readProgress(await storage.read(PROGRESS));
  if (read.status !== 'ok') throw new Error(read.status);
  return read.progress;
};

/** Escolhe um ficheiro como a pessoa o faria. */
async function choose(content: string | File) {
  const file =
    typeof content === 'string'
      ? new File([content], 'ponte-progresso.json', { type: 'application/json' })
      : content;
  await screen.findByRole('button', { name: 'Importar' });
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error('Missing file input');
  await userEvent.upload(input, file);
}
const facts = (dialog: HTMLElement) =>
  Object.fromEntries(
    within(dialog)
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling?.textContent]),
  );

let exported: File[];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  exported = [];
  // O jsdom não faz transferências.
  URL.createObjectURL = (file) => {
    exported.push(file as File);
    return 'blob:ponte';
  };
  URL.revokeObjectURL = () => undefined;
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.documentElement.removeAttribute('data-theme');
});

describe('exportar', () => {
  it('cria um ficheiro com a data no nome, que se pode importar', async () => {
    const storage = storageOf(here, { preferences: { ...defaults, theme: 'dark' } });
    await open('/settings', storage);
    expect(await screen.findByText(/Ainda não fizeste nenhuma cópia/)).toBeVisible();
    await press('Exportar');
    expect(await screen.findByText('Cópia criada')).toBeVisible();
    expect(screen.getByText(/«ponte-progresso-2026-03-23\.json»/)).toBeVisible();
    expect(screen.getByText('Última cópia feita aqui: 23 de março.')).toBeVisible();

    const [file] = exported;
    expect(file?.name).toBe('ponte-progresso-2026-03-23.json');
    const content = JSON.parse((await file?.text()) ?? '') as Record<string, unknown>;
    expect(content).toMatchObject({ app: 'ponte', preferences: { theme: 'dark' } });
    expect(content.progress).toEqual(here);
    // O registo das cópias é deste dispositivo.
    expect(JSON.stringify(content)).not.toContain('exportedOn');
    expect(await storage.read('backup')).toMatchObject({ exportedOn: '2026-03-23' });
  });

  it('sem progresso, só deixa importar', async () => {
    await open('/settings', createMemoryStorage());
    expect(await screen.findByText(/Ainda não há progresso neste dispositivo/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Exportar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Importar' })).toBeEnabled();
  });

  it.each([
    [
      'de uma versão mais recente',
      { version: 9 },
      /guardado por uma versão mais recente da app\. .*exporta depois/,
    ],
    ['estragado', { version: 1, x: 1 }, /a cópia sairia vazia/],
  ])('com o progresso %s, explica em vez de criar uma cópia vazia', async (_, old, message) => {
    await open('/settings', storageOf(old));
    await userEvent.click(await screen.findByRole('button', { name: 'Exportar' }));
    expect(await screen.findByText(message)).toBeVisible();
    expect(exported).toEqual([]);
  });

  it('se não conseguir gravar no dispositivo, exporta na mesma o que está à vista', async () => {
    const storage = storageOf(here);
    storage.update = () => Promise.reject(new Error('full'));
    await open('/settings', storage);
    await userEvent.click(await screen.findByRole('button', { name: 'Exportar' }));
    expect(await screen.findByText('Cópia criada')).toBeVisible();
    expect(exported).toHaveLength(1);
  });
});

describe('importar', () => {
  it('mostra o que está no ficheiro e só junta depois do sim', async () => {
    const storage = storageOf(here);
    await open('/settings', storage);
    await choose(backupOf(there));
    const dialog = await screen.findByRole('alertdialog', { name: 'Juntar este progresso?' });
    // As unidades que só o ficheiro abriu também contam no resumo.
    expect(facts(dialog)).toEqual({
      'Lições feitas': '5',
      'Palavras treinadas': '15',
      'Último dia de estudo': '22 de março',
    });
    expect(within(dialog).getByText('Cópia feita a 22 de março')).toBeVisible();
    expect(
      within(dialog).getByText(
        'Junta-se ao que já tens neste dispositivo: as lições e as respostas dos dois ficam guardadas.',
      ),
    ).toBeVisible();
    // Com as mesmas definições, não há nada para escolher.
    expect(within(dialog).queryByRole('checkbox')).toBeNull();
    expect(await storage.read(PROGRESS)).toBe(here);

    await press('Juntar');
    expect(await screen.findByText('Progresso juntado')).toBeVisible();
    expect(
      screen.getByText('Tens 5 lições feitas e 15 palavras treinadas neste dispositivo.'),
    ).toBeVisible();
    const joined = await saved(storage);
    expect(joined).toEqual(mergeProgress(here, there));
    expect(joined.exercises.total).toBe(here.exercises.total + there.exercises.total);

    // Repetir não conta a dobrar.
    await choose(backupOf(there));
    await screen.findByRole('alertdialog');
    await press('Juntar');
    expect(await screen.findByText('Já tinhas tudo o que está neste ficheiro')).toBeVisible();
    expect(await saved(storage)).toEqual(joined);

    await userEvent.click(screen.getByRole('link', { name: 'Início' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Titlu 2' })).toBeVisible();
  });

  it('uma lição que ficou a meio no outro dispositivo recomeça aqui, e explica-se', async () => {
    const storage = createMemoryStorage();
    const { unmount } = await open('/settings', storage);
    const recorded = { startedAt: NOW - DAY, entries: 3, isFinished: false };
    const half = { doneAt: null, bestScore: null, runs: 0, recorded };
    await choose(backupOf({ ...there, lessons: { ...there.lessons, 't-u02.l2': half } }));
    await screen.findByRole('alertdialog');
    await press('Juntar');
    await screen.findByText('Progresso juntado');
    unmount();
    await open('/lesson/t-u02.l2', storage);
    expect(await screen.findByText(/ficou a meio noutro dispositivo/)).toBeVisible();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '0 de 9');
  });

  it('cancelar não muda nada', async () => {
    const storage = storageOf(here);
    await open('/settings', storage);
    await choose(backupOf(there, { ...defaults, theme: 'dark' }));
    await screen.findByRole('alertdialog');
    await press('Cancelar');
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
    expect(await storage.read(PROGRESS)).toBe(here);
    expect(await storage.read('backup')).toBeUndefined();
    expect(document.documentElement).not.toHaveAttribute('data-theme');
  });

  it('aceita uma cópia feita pela primeira versão da app', async () => {
    const storage = createMemoryStorage();
    await open('/settings', storage);
    const old = { ...(JSON.parse(backupOf(there)) as object), progress: asVersion1(there) };
    await choose(JSON.stringify(old));
    await screen.findByRole('alertdialog');
    await press('Juntar');
    expect(await screen.findByText('Progresso juntado')).toBeVisible();
    expect(await saved(storage)).toMatchObject({ version: 2, seconds: there.seconds });
  });

  it('as definições do ficheiro só se aplicam se a pessoa quiser, e só as válidas', async () => {
    const preferences = { theme: 'dark', dailyGoalMinutes: 7, audioSpeed: 'slow', speaking: 'on' };
    const storage = storageOf(here);
    await open('/settings', storage);
    await choose(backupOf(there, preferences));
    const option = await screen.findByRole('checkbox', {
      name: 'Usar também as definições do ficheiro',
    });
    expect(option).not.toBeChecked();
    // Sete minutos não é um objetivo que exista, e o acordo para falar dá-se em cada dispositivo.
    expect(option).toHaveAccessibleDescription('Tema: Escuro · Velocidade do áudio: Lenta');
    await userEvent.click(option);
    await press('Juntar');
    await screen.findByText('Progresso juntado');
    await waitFor(async () => {
      expect(await storage.read('preferences')).toEqual({
        ...defaults,
        theme: 'dark',
        audioSpeed: 'slow',
      });
    });
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByRole('radio', { name: 'Escuro' })).toBeChecked();
  });

  const text = backupOf(there);
  it.each([
    ['cortado a meio', text.slice(0, 2000), /incompleta ou estragada/, /Exporta outra vez/],
    [
      'de outra app',
      '{"olá":1}',
      /não é uma cópia do Ponte/,
      /O nome começa por «ponte-progresso»/,
    ],
    [
      'de uma versão mais recente',
      text.replace('"version":1', '"version":9'),
      /vem de uma versão mais recente/,
      /Atualiza a app/,
    ],
    [
      'de outro curso',
      text.replaceAll('ro-pt-pt', 'it-pt-pt'),
      /é de outro curso/,
      /só se pode juntar progresso de romeno/,
    ],
  ])('um ficheiro %s não entra, e a app diz o que fazer', async (_, content, title, advice) => {
    const storage = storageOf(here);
    await open('/settings', storage);
    await choose(content);
    expect(await screen.findByText(title)).toBeVisible();
    expect(screen.getByText(advice)).toBeVisible();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(await storage.read(PROGRESS)).toBe(here);
  });

  it('um ficheiro enorme nem se chega a ler; um que não se abre explica-se', async () => {
    await open();
    const huge = new File(['x'], 'filme.json');
    Object.defineProperty(huge, 'size', { value: MAX_BACKUP_BYTES + 1 });
    const read = vi.spyOn(huge, 'text');
    await choose(huge);
    expect(await screen.findByText(/demasiado grande/)).toBeVisible();
    expect(read).not.toHaveBeenCalled();

    const lost = new File(['x'], 'nuvem.json');
    lost.text = () => Promise.reject(new DOMException('gone', 'NotReadableError'));
    await choose(lost);
    expect(await screen.findByText('Não foi possível abrir o ficheiro')).toBeVisible();
    expect(screen.queryByText(/demasiado grande/)).toBeNull();
  });

  it('sem internet e com unidades por carregar, pede para tentar mais tarde', async () => {
    const storage = createMemoryStorage();
    // Aqui só está a primeira unidade, e a segunda não se consegue ir buscar.
    const { router } = await open('/settings', storage);
    router.options.context.queryClient.removeQueries({ queryKey: ['unit', 't-u02'] });
    await choose(backupOf(there));
    expect(await screen.findByText('Faltam partes do curso neste dispositivo')).toBeVisible();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(await storage.read(PROGRESS)).toBeUndefined();
  });

  it('se o progresso daqui é de uma versão mais recente, não lhe toca', async () => {
    const newer = { version: 9, algo: true };
    const storage = storageOf(newer);
    await open('/settings', storage);
    await choose(backupOf(there));
    await screen.findByRole('alertdialog');
    await press('Juntar');
    expect(await screen.findByText('Primeiro, atualiza a app')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Ficar com o do ficheiro' })).toBeNull();
    expect(await storage.read(PROGRESS)).toBe(newer);
  });

  it('se o progresso daqui está estragado, deixa ficar com o do ficheiro sem o apagar', async () => {
    const broken = { version: 1, lessons: 'x' };
    const storage = storageOf(broken);
    const update = vi.spyOn(storage, 'update');
    await open('/settings', storage);
    await choose(backupOf(there, { ...defaults, theme: 'dark' }));
    await userEvent.click(await screen.findByRole('checkbox'));
    await press('Juntar');
    expect(await screen.findByText(/^Não conseguimos ler o progresso deste/)).toBeVisible();
    // Enquanto não juntar, também não muda as definições.
    expect(await storage.read(PROGRESS)).toBe(broken);
    expect(document.documentElement).not.toHaveAttribute('data-theme');

    await press('Ficar com o do ficheiro');
    expect(await screen.findByText('Progresso juntado')).toBeVisible();
    expect(await saved(storage)).toEqual(mergeProgress(emptyProgress('ro-pt-pt'), there));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    const kept = update.mock.calls
      .flatMap(([keys, change]) => Object.entries(change({ [keys[0] ?? '']: broken })))
      .find(([key]) => key.startsWith(`${PROGRESS}:old:`));
    expect(kept?.[1]).toBe(broken);
  });

  it('sem conseguir gravar, avisa e não diz que juntou', async () => {
    const storage = storageOf(here);
    storage.update = () => Promise.reject(new Error('full'));
    await open('/settings', storage);
    await choose(backupOf(there));
    await screen.findByRole('alertdialog');
    await press('Juntar');
    expect(await screen.findByText('Não foi possível guardar neste dispositivo')).toBeVisible();
    expect(await storage.read(PROGRESS)).toBe(here);
  });
});

describe('lembrete', () => {
  const log = { exportedOn: null, remindedOn: null, isDismissed: false };
  const days = (count: number) => ({
    seconds: Object.fromEntries(
      Array.from({ length: count }, (_, i) => [`2026-03-${String(i + 1).padStart(2, '0')}`, 60]),
    ),
  });

  it('só depois de haver algo a perder, e no máximo num dia por mês', () => {
    expect(isReminderDue(log, days(2), '2026-03-23')).toBe(false);
    expect(isReminderDue(log, days(3), '2026-03-23')).toBe(true);
    const shown = { ...log, remindedOn: '2026-03-23' };
    expect(isReminderDue(shown, days(9), '2026-03-23')).toBe(true);
    expect(isReminderDue({ ...shown, isDismissed: true }, days(9), '2026-03-23')).toBe(false);
    expect(isReminderDue(shown, days(9), '2026-03-24')).toBe(false);
    expect(isReminderDue(shown, days(9), '2026-04-21')).toBe(false);
    expect(isReminderDue(shown, days(9), '2026-04-22')).toBe(true);
    // Uma cópia feita nas Definições também conta.
    const exported = { ...log, exportedOn: '2026-03-20' };
    expect(isReminderDue(exported, days(9), '2026-04-18')).toBe(false);
    expect(isReminderDue(exported, days(9), '2026-04-19')).toBe(true);
    // Uma data do futuro, de quando o relógio esteve errado, não cala o lembrete para sempre.
    expect(isReminderDue({ ...log, exportedOn: '2030-01-01' }, days(9), '2026-03-23')).toBe(true);
  });

  const REMINDER = /só existe neste dispositivo e pode perder-se/;

  it('aparece no Início, manda-se embora e não volta no dia seguinte', async () => {
    const storage = storageOf(there);
    const first = await open('/', storage);
    expect(await screen.findByText(REMINDER)).toBeVisible();
    await press('Agora não');
    expect(screen.queryByText(REMINDER)).toBeNull();
    expect(await storage.read('backup')).toEqual({
      exportedOn: null,
      remindedOn: '2026-03-23',
      isDismissed: true,
    });
    expect(await storage.read('preferences')).toBeUndefined();
    first.unmount();

    vi.setSystemTime(NOW + DAY);
    const second = await open('/', storage);
    await screen.findByRole('link', { name: 'Continuar' });
    expect(screen.queryByText(REMINDER)).toBeNull();
    second.unmount();
    vi.setSystemTime(NOW + 30 * DAY);
    await open('/', storage);
    expect(await screen.findByText(REMINDER)).toBeVisible();
  });

  it('depois de importar uma cópia, espera um mês, como se tivesse sido dispensado', async () => {
    const storage = storageOf(here);
    const first = await open('/settings', storage);
    await choose(backupOf(there));
    await screen.findByRole('alertdialog');
    await press('Juntar');
    await screen.findByText('Progresso juntado');
    await userEvent.click(screen.getByRole('link', { name: 'Início' }));
    await screen.findByRole('link', { name: 'Continuar' });
    expect(screen.queryByText(REMINDER)).toBeNull();
    first.unmount();

    // Fica guardado: também não aparece ao abrir a app outra vez.
    vi.setSystemTime(NOW + 29 * DAY);
    const second = await open('/', storage);
    await screen.findByRole('link', { name: 'Continuar' });
    expect(screen.queryByText(REMINDER)).toBeNull();
    second.unmount();
    vi.setSystemTime(NOW + 30 * DAY);
    await open('/', storage);
    expect(await screen.findByText(REMINDER)).toBeVisible();
  });

  it('deixa guardar a cópia logo ali', async () => {
    await open('/', storageOf(there));
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar uma cópia' }));
    expect(await screen.findByText('Cópia criada')).toBeVisible();
    expect(exported).toHaveLength(1);
    expect(screen.queryByText(REMINDER)).toBeNull();
  });

  it('nos primeiros dias não aparece', async () => {
    await open('/', storageOf(here));
    await screen.findByRole('link', { name: 'Continuar' });
    expect(screen.queryByText(REMINDER)).toBeNull();
  });
});
