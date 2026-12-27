"""python -m unittest discover tools/audio"""

import unittest

from pronunciation import correct

COPII = {"copii": "kopˈiɪ"}


class CorrectTest(unittest.TestCase):
    def test_moves_the_stress_of_a_listed_word(self):
        self.assertEqual(correct("Ai copii?", ["ˈaɪ kˈopiɪ?"], COPII), ["ˈaɪ kopˈiɪ?"])

    def test_leaves_other_words_alone(self):
        self.assertEqual(correct("Copiii vin.", ["kopˈiji vˈin."], COPII), ["kopˈiji vˈin."])
        self.assertEqual(correct("Bine.", ["bˈine."], COPII), ["bˈine."])

    def test_corrects_every_sentence(self):
        self.assertEqual(
            correct("Copii! Ai copii?", ["kˈopiɪ!", "ˈaɪ kˈopiɪ?"], COPII),
            ["kopˈiɪ!", "ˈaɪ kopˈiɪ?"],
        )

    def test_fails_when_the_correction_does_not_apply(self):
        with self.assertRaises(ValueError):
            correct("Ai copii?", ["ˈaɪ altˈa?"], COPII)

    def test_a_stressed_i_becomes_a_full_vowel(self):
        fixed = correct("Soție.", ["sˈotsje."], {"soție": "sotsˈiʲe"})
        self.assertEqual(fixed, ["sotsˈiʲe."])


if __name__ == "__main__":
    unittest.main()
