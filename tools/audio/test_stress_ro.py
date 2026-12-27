import unittest

from stress_ro import compare, forms_in, spoken_stress, suggest

PAGE = """
<td class="form"> <ul class="commaList"><li class="" title="">cop<span class="tonic-accent">i</span>i</li>
</ul></td><td class="form"> <ul class="commaList"><li class="" title="">c<span class="tonic-accent">o</span>pii</li>
<li class="notRecommended" title="formă nerecomandată">cop<span class="tonic-accent">i</span>lașii</li></ul></td>
<td class="form"> <ul><li>merg</li></ul></td>
"""


class Forms(unittest.TestCase):
    def test_reads_the_marked_vowel_of_each_form(self):
        self.assertEqual(forms_in(PAGE), {"copii": [1, 3], "copilașii": [3]})


class SpokenStress(unittest.TestCase):
    def test_finds_the_letter_under_the_stress(self):
        self.assertEqual(spoken_stress("copii", "kˈopiɪ"), 1)
        self.assertEqual(spoken_stress("copii", "kopˈiɪ"), 3)
        self.assertEqual(spoken_stress("ceasuri", "tʃasˈuɾʲ"), 4)
        self.assertEqual(spoken_stress("deschisă", "deskˈisə"), 5)
        self.assertEqual(spoken_stress("exact", "eɡzˈakt"), 2)

    def test_the_weak_mark_counts_when_it_is_the_only_one(self):
        self.assertEqual(spoken_stress("este", "jˌeste"), 0)
        self.assertEqual(spoken_stress("telefon", "tˌelefˈon"), 5)
        self.assertEqual(spoken_stress("dumneavoastră", "dˌumneavˌɔastɾə"), 7)

    def test_the_last_strong_mark_wins(self):
        self.assertEqual(spoken_stress("mic-dejun", "mˈikdeʒˈun"), 7)

    def test_a_mark_with_no_vowel_does_not_count(self):
        self.assertEqual(spoken_stress("sunteți", "sˌuntetsʲˌʲ"), 1)

    def test_a_glide_after_the_vowel_does_not_confuse(self):
        self.assertEqual(spoken_stress("bucătărie", "bˌukətəɾˈiʲe"), 7)


class Compare(unittest.TestCase):
    def test_says_what_is_right_wrong_and_unknown(self):
        forms = {"farmacia": [6], "copii": [1, 3], "școală": [3]}
        self.assertEqual(compare("farmacia", "farmˈatʃja", forms), "errado")
        self.assertEqual(compare("copii", "kopˈiɪ", forms), "dúvida")
        self.assertEqual(compare("școală", "ʃkˈɔalə", forms), "certo")
        self.assertEqual(compare("Ioana", "jɔˈana", forms), "desconhecido")
        self.assertEqual(compare("da", "dˈa", forms), "certo")


class Suggest(unittest.TestCase):
    def test_moves_the_stress_to_the_right_letter(self):
        self.assertEqual(suggest("bunic", "bˈunik", 3), "bunˈik")
        self.assertEqual(suggest("camere", "kamˈeɾe", 1), "kˈameɾe")
        self.assertEqual(suggest("pisicile", "pˈisitʃˌile", 3), "pisˈitʃile")

    def test_a_stressed_i_becomes_a_full_vowel(self):
        self.assertEqual(suggest("soția", "sˈotsja", 3), "sotsˈiʲa")

    def test_marks_a_diphthong_at_its_start_as_the_voice_does(self):
        self.assertEqual(suggest("ceasuri", "tʃeasˈurʲ", 2), "tʃˈeasurʲ")
        self.assertEqual(suggest("dumneavoastră", "dˈumneavˌɔastɾə", 8), "dumneavˈɔastɾə")


if __name__ == "__main__":
    unittest.main()
