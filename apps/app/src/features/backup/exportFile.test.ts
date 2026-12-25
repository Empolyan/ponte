import { Capacitor } from '@capacitor/core';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { exportFile } from './exportFile.ts';

const plugins = vi.hoisted(() => ({ rmdir: vi.fn(), writeFile: vi.fn(), share: vi.fn() }));
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: { rmdir: plugins.rmdir, writeFile: plugins.writeFile },
}));
vi.mock('@capacitor/share', () => ({ Share: { share: plugins.share } }));

const run = () => exportFile('ponte.json', '{"app":"ponte"}', 'Guardar');

beforeEach(() => {
  vi.resetAllMocks();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('no APK, guarda na cache, na única pasta partilhável, e abre a partilha', async () => {
  vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
  // Da primeira vez não há cópias antigas para apagar.
  plugins.rmdir.mockRejectedValue(new Error('does not exist'));
  plugins.writeFile.mockResolvedValue({ uri: 'file:///cache/exports/ponte.json' });
  plugins.share.mockResolvedValue({ activityType: '' });
  expect(await run()).toBe('shared');
  expect(plugins.writeFile).toHaveBeenCalledWith({
    path: 'exports/ponte.json',
    data: '{"app":"ponte"}',
    directory: 'CACHE',
    encoding: 'utf8',
    recursive: true,
  });
  expect(plugins.share).toHaveBeenCalledWith({
    files: ['file:///cache/exports/ponte.json'],
    dialogTitle: 'Guardar',
  });

  // Fechar o menu não é uma falha; não conseguir gravar, sim.
  plugins.share.mockRejectedValue(new Error('Share canceled'));
  expect(await run()).toBe('cancelled');
  plugins.writeFile.mockRejectedValue(new Error('no space'));
  expect(await run()).toBe('failed');
});

it('instalada no iPhone, abre a partilha de ficheiros', async () => {
  const share = vi.fn<(data: ShareData) => Promise<void>>().mockResolvedValue(undefined);
  const canShare = vi.fn().mockReturnValue(true);
  vi.stubGlobal('navigator', { standalone: true, canShare, share });
  expect(await run()).toBe('shared');
  const file = share.mock.calls[0]?.[0].files?.[0];
  expect(file?.name).toBe('ponte.json');
  expect(await file?.text()).toBe('{"app":"ponte"}');
  share.mockRejectedValue(new DOMException('closed', 'AbortError'));
  expect(await run()).toBe('cancelled');
});

it('no browser, faz uma transferência; se falhar, diz', async () => {
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    expect(this.download).toBe('ponte.json');
    expect(this.href).toBe('blob:ponte');
  });
  URL.createObjectURL = () => 'blob:ponte';
  expect(await run()).toBe('downloaded');
  expect(click).toHaveBeenCalledOnce();
  URL.createObjectURL = () => {
    throw new Error('blocked');
  };
  expect(await run()).toBe('failed');
});
