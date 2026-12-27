import unittest

import numpy as np

from generate import PEAK, level

RATE = 22050


def tone(seconds: float, volume: float) -> np.ndarray:
    return volume * np.sin(np.arange(int(seconds * RATE)) * 2 * np.pi * 200 / RATE)


def loudness(audio: np.ndarray) -> float:
    return 20 * np.log10(np.sqrt(np.mean(audio**2)))


class Level(unittest.TestCase):
    def test_same_volume_whatever_the_original(self):
        quiet, loud = level(tone(1, 0.05), RATE), level(tone(1, 0.8), RATE)
        self.assertAlmostEqual(loudness(quiet), loudness(loud), delta=0.1)

    def test_a_short_peak_does_not_lower_the_rest(self):
        spiky = tone(1, 0.1)
        spiky[1000:1100] *= 9
        plain = level(tone(1, 0.1), RATE)
        result = level(spiky, RATE)
        self.assertAlmostEqual(loudness(result[RATE // 2 :]), loudness(plain[RATE // 2 :]), delta=1)
        self.assertLessEqual(np.abs(result).max(), PEAK + 1e-6)

    def test_silence_does_not_count(self):
        paused = np.concatenate([tone(1, 0.1), np.zeros(RATE), tone(1, 0.1)])
        alone = level(tone(1, 0.1), RATE)
        self.assertAlmostEqual(
            loudness(level(paused, RATE)[: RATE // 2]), loudness(alone[: RATE // 2]), delta=0.3
        )


if __name__ == "__main__":
    unittest.main()
