"""Lê textos com o Piper e grava-os em MP3. É chamado por `src/generate-audio.ts`.

Recebe em JSON, pela entrada: `voice` (ficheiro da voz), `pronunciation` (palavras a corrigir) e
`items` (`text` e `file` de cada som).
"""

import json
import sys
from pathlib import Path

import lameenc
import numpy as np
from piper_tts import PiperVoice

from pronunciation import correct

KBPS = 48
# Pausa entre duas frases do mesmo texto e margem no fim, para o som não acabar de repente.
PAUSE = 0.35
MARGIN = 0.12
# Volume médio da fala e máximo, de 0 a 1.
VOLUME = 0.15
PEAK = 0.9
# Abaixo disto é silêncio.
QUIET = 0.01


def synthesize(voice: PiperVoice, text: str, pronunciation: dict[str, str]):
    phonemes = ["".join(part) for part in voice.phonemize(text)]
    rate = voice.config.sample_rate
    parts = []
    for part in correct(text, phonemes, pronunciation):
        audio = voice.phoneme_ids_to_audio(voice.phonemes_to_ids(list(part)))
        parts += [trim(np.asarray(audio).squeeze()), np.zeros(int(PAUSE * rate))]
    parts[-1] = np.zeros(int(MARGIN * rate))
    return level(np.concatenate(parts), rate), rate


def level(audio: np.ndarray, rate: int) -> np.ndarray:
    """Dá a todos os sons o mesmo volume médio e baixa só os picos que passem do máximo."""
    # Baixar os picos muda a média: repete-se até acertar.
    for _ in range(5):
        audio = limit(audio * (VOLUME / speech_volume(audio, rate)), rate)
    return audio


def speech_volume(audio: np.ndarray, rate: int) -> float:
    """Volume médio sem contar com as pausas."""
    size = rate // 50
    power = np.array([np.mean(audio[i : i + size] ** 2) for i in range(0, len(audio), size)])
    return float(np.sqrt(power[power > power.max() / 100].mean()))


def limit(audio: np.ndarray, rate: int) -> np.ndarray:
    """O volume desce e sobe aos poucos à volta de um pico, para não se ouvir um estalo."""
    reach = rate // 200
    around = np.pad(np.abs(audio), 2 * reach)
    near = np.lib.stride_tricks.sliding_window_view(around, 4 * reach + 1).max(axis=1)
    gain = np.pad(np.minimum(1, PEAK / np.maximum(near, PEAK)), reach, mode="edge")
    return audio * np.convolve(gain, np.full(2 * reach + 1, 1 / (2 * reach + 1)), "valid")


def trim(audio: np.ndarray) -> np.ndarray:
    """Tira o silêncio das pontas, com uma folga para não cortar o som."""
    loud = np.flatnonzero(np.abs(audio) > QUIET * np.abs(audio).max())
    return audio[max(0, loud[0] - 600) : loud[-1] + 1200]


def encode(audio: np.ndarray, rate: int) -> bytes:
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(KBPS)
    encoder.set_in_sample_rate(rate)
    encoder.set_channels(1)
    encoder.set_quality(2)
    encoder.silence()
    pcm = (audio * 32767).astype("<i2").tobytes()
    return bytes(encoder.encode(pcm) + encoder.flush())


def main() -> None:
    job = json.loads(sys.stdin.buffer.read())
    voice = PiperVoice.load(job["voice"])
    for item in job["items"]:
        audio, rate = synthesize(voice, item["text"], job["pronunciation"])
        Path(item["file"]).write_bytes(encode(audio, rate))


if __name__ == "__main__":
    main()
