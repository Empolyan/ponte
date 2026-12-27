"""Lê textos com o Piper e grava-os em MP3. É chamado por `src/generate-audio.ts`.

Recebe em JSON, pela entrada: `voice` (ficheiro da voz), `pronunciation` (palavras a corrigir) e
`items` (`text`, `slow` e `file` de cada som).
"""

import json
import sys
from pathlib import Path

import lameenc
import numpy as np
from piper_tts import PiperVoice, SynthesisConfig

from pronunciation import correct

KBPS = 48
# Pausa entre duas frases do mesmo texto e margem no fim, para o som não acabar de repente.
PAUSE = 0.35
MARGIN = 0.12
SLOW = 1.5
PEAK = 0.9
# Abaixo disto é silêncio.
QUIET = 0.01


def synthesize(voice: PiperVoice, text: str, slow: bool, pronunciation: dict[str, str]):
    # A voz aprendeu com frases inteiras: sem um ponto, corta o fim das palavras soltas.
    sentence = text if text[-1] in ".!?…" else f"{text}."
    phonemes = ["".join(part) for part in voice.phonemize(sentence)]
    config = SynthesisConfig(length_scale=SLOW if slow else 1.0)
    rate = voice.config.sample_rate
    parts = []
    for part in correct(sentence, phonemes, pronunciation):
        audio = voice.phoneme_ids_to_audio(voice.phonemes_to_ids(list(part)), config)
        parts += [trim(np.asarray(audio).squeeze()), np.zeros(int(PAUSE * rate))]
    parts[-1] = np.zeros(int(MARGIN * rate))
    audio = np.concatenate(parts)
    return audio * (PEAK / np.abs(audio).max()), rate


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
        audio, rate = synthesize(voice, item["text"], item["slow"], job["pronunciation"])
        Path(item["file"]).write_bytes(encode(audio, rate))


if __name__ == "__main__":
    main()
