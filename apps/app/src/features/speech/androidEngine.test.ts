import { beforeEach, expect, it, vi } from 'vitest';
import { androidEngine } from './androidEngine.ts';

const plugin = vi.hoisted(() => ({
  getSupportedVoices: vi.fn(),
  speak: vi.fn(),
  stop: vi.fn(),
}));
vi.mock('@capacitor-community/text-to-speech', () => ({ TextToSpeech: plugin }));

const voice = (voiceURI: string, lang: string) => ({ voiceURI, lang, localService: true });

beforeEach(() => {
  vi.resetAllMocks();
  plugin.stop.mockResolvedValue(undefined);
  plugin.speak.mockResolvedValue(undefined);
});

it('escolhe a voz pela posição na lista atual', async () => {
  plugin.getSupportedVoices.mockResolvedValue({
    voices: [voice('en', 'en-US'), voice('ro', 'ro-RO')],
  });
  await androidEngine.speak({ text: 'casă', voiceId: 'ro', rate: 0.6 });
  expect(plugin.speak).toHaveBeenCalledWith({ text: 'casă', lang: 'ro-RO', voice: 1, rate: 0.6 });
  expect(androidEngine.voices()).toMatchObject([{ id: 'en' }, { id: 'ro' }]);
});

it('se a voz desapareceu, falha em vez de ler com outra', async () => {
  plugin.getSupportedVoices.mockResolvedValue({ voices: [voice('en', 'en-US')] });
  await expect(androidEngine.speak({ text: 'casă', voiceId: 'ro', rate: 1 })).rejects.toThrow();
  expect(plugin.speak).not.toHaveBeenCalled();
});

it('um pedido interrompido termina sem erro e não chega a ler', async () => {
  plugin.getSupportedVoices.mockResolvedValue({ voices: [voice('ro', 'ro-RO')] });
  const speaking = androidEngine.speak({ text: 'casă', voiceId: 'ro', rate: 1 });
  androidEngine.stop();
  await expect(speaking).resolves.toBeUndefined();
  await Promise.resolve();
  expect(plugin.speak).not.toHaveBeenCalled();
});
