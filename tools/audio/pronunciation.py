"""Corrige o acento das palavras que a voz diz mal."""

import re

# Ao mudar o acento, um «i» ou um «u» pode passar de semivogal a vogal.
SAME = str.maketrans({"ˈ": "", "ˌ": "", "ʲ": "", "j": "i", "ɪ": "i", "w": "u", "ʊ": "u"})
# Os sons de uma palavra, sem os espaços nem a pontuação à volta.
SOUNDS = re.compile(r"[^\s.,;:!?…]+")


def correct(text: str, sentences: list[str], pronunciation: dict[str, str]) -> list[str]:
    """Troca os sons das palavras da lista. Só muda o acento e o «i» ou «u» que ele torna vogal."""
    for word in dict.fromkeys(re.findall(r"[^\W\d_]+(?:-[^\W\d_]+)*", text.lower())):
        right = pronunciation.get(word)
        if right is None:
            continue
        sounds = right.translate(SAME)
        found = 0

        def swap(match: re.Match[str]) -> str:
            nonlocal found
            if match.group().translate(SAME) != sounds:
                return match.group()
            found += 1
            return right

        sentences = [SOUNDS.sub(swap, sentence) for sentence in sentences]
        if not found:
            raise ValueError(f"a correção de «{word}» não se aplica em «{text}»: {sentences}")
    return sentences
