"""Compara o acento que a voz dá a cada palavra romena com o do dexonline.

Lê os textos de `.audio/out/index.json` (corre antes `pnpm audio`). O que o dicionário respondeu fica
em `.audio/dexonline.json`: só se pede uma vez cada palavra, e devagar, como o site pede.

    python tools/audio/stress_ro.py packages/content/courses/ro/pt-PT/a1
"""

import json
import re
import subprocess
import sys
import time
import urllib.parse
from pathlib import Path

from pronunciation import correct

ROOT = Path(__file__).parents[2]
HOME = ROOT / ".audio"
CACHE = HOME / "dexonline.json"
# O `robots.txt` do dexonline pede 2 segundos entre pedidos.
DELAY = 2.5

WORD = re.compile(r"[^\W\d_]+(?:-[^\W\d_]+)*")
SOUNDS = re.compile(r"[^\s.,;:!?…—–-]+")
VOWELS = "aăâeiîou"
SPOKEN = {
    "a": "a", "ă": "ə", "â": "ɨy", "î": "ɨy", "e": "eɛj", "i": "iɪjʲ", "o": "oɔ", "u": "uʊw",
}  # fmt: skip
SPOKEN_VOWELS = "aəɨyeɛiɪoɔuʊ"
DIPHTHONGS = ("oa", "ea")


def forms_in(page: str) -> dict[str, list[int]]:
    """Posição da vogal acentuada em cada forma das tabelas de flexão da página."""
    forms: dict[str, set[int]] = {}
    for cell in re.findall(r'<td class="form">(.*?)</td>', page, re.S):
        for item in re.findall(r"<li[^>]*>(.*?)</li>", cell, re.S):
            marked = re.sub(r'<span class="tonic-accent">(.*?)</span>', r"\1´", item)
            form = re.sub(r"<[^>]*>|\s", "", marked).lower()
            if form.count("´") == 1:
                forms.setdefault(form.replace("´", ""), set()).add(form.index("´") - 1)
    return {form: sorted(places) for form, places in forms.items()}


def cost(letter: str, sound: str) -> float:
    if letter in VOWELS:
        return 0 if sound in SPOKEN[letter] else 1 if sound in SPOKEN_VOWELS else 3
    return 3 if sound in SPOKEN_VOWELS else 0 if letter == sound else 0.5


def align(word: str, heard: str) -> list[int]:
    """A letra que corresponde a cada som."""
    rows = [[(float(j), "som") for j in range(len(heard) + 1)]]
    for i, letter in enumerate(word, 1):
        row = [(float(i), "letra")]
        for j, sound in enumerate(heard, 1):
            row.append(
                min(
                    (rows[-1][j - 1][0] + cost(letter, sound), "ambos"),
                    (rows[-1][j][0] + 1, "letra"),
                    (row[-1][0] + 1, "som"),
                )
            )
        rows.append(row)
    letters = [0] * len(heard)
    i, j = len(word), len(heard)
    while j > 0:
        step = rows[i][j][1]
        if step != "letra":
            j -= 1
            letters[j] = max(i - 1, 0)
        if step != "som":
            i -= 1
    return letters


def spoken_stress(word: str, sounds: str) -> int:
    """A letra que fica debaixo do acento. O sinal fraco só conta se não houver outro."""
    sounds = sounds.replace("ˌʲ", "ʲ")
    before = sounds.rpartition("ˈ" if "ˈ" in sounds else "ˌ")[0]
    return align(word, bare(sounds))[len(bare(before))]


def bare(sounds: str) -> str:
    return re.sub("[ˈˌʲ]", "", sounds)


def suggest(word: str, sounds: str, place: int) -> str:
    """Os mesmos sons com o acento na letra `place`."""
    plain = re.sub("[ˈˌ]", "", sounds)
    letters = iter(align(word, bare(sounds)))
    under = [None if sound == "ʲ" else next(letters) for sound in plain]
    # Num ditongo, a voz marca a primeira letra.
    index = under.index(place - 1 if word[place - 1 : place + 1] in DIPHTHONGS else place)
    rest = plain[index:]
    # «soție»: sem acento, o «i» é semivogal; com ele, passa a vogal.
    if rest[0] == "j":
        rest = f"iʲ{rest[1:]}"
    return f"{plain[:index]}ˈ{rest}"


def compare(word: str, sounds: str, forms: dict[str, list[int]]) -> str:
    if sum(sound in SPOKEN_VOWELS for sound in sounds) < 2 or not re.search("[ˈˌ]", sounds):
        return "certo"
    places = forms.get(word)
    if places is None:
        return "desconhecido"
    place = spoken_stress(word, sounds)
    # Nos ditongos «oa» e «ea», a voz põe o acento na primeira letra e o dicionário na segunda.
    same = {place, place + 1} if word[place : place + 2] in DIPHTHONGS else {place}
    if not same & set(places):
        return "errado"
    return "certo" if len(places) == 1 else "dúvida"


def look_up(word: str) -> dict[str, list[int]]:
    url = f"https://dexonline.ro/definitie/{urllib.parse.quote(word)}/paradigma"
    page = subprocess.run(
        ["curl", "-sL", "--compressed", "--max-time", "60", "-A", "Mozilla/5.0", url],
        capture_output=True,
        check=True,
    ).stdout.decode("utf-8")
    if "dexonline" not in page:
        raise RuntimeError(f"o dexonline não respondeu a «{word}»")
    time.sleep(DELAY)
    return forms_in(page)


def readings(texts: list[str]) -> tuple[dict[tuple[str, str], str], list[str]]:
    """Cada palavra com os sons que a voz lhe dá, e um texto onde aparece."""
    from piper_tts import PiperVoice

    model = json.loads((ROOT / "packages/content/languages/ro.json").read_text("utf-8"))
    voice = PiperVoice.load(HOME / f"voices/{model['tts']['piperVoice']}.onnx")
    fixes = json.loads(
        (ROOT / "packages/content/languages/ro/pronunciation.json").read_text("utf-8")
    )["stress"]
    found: dict[tuple[str, str], str] = {}
    apart = []
    for text in texts:
        phonemes = ["".join(part) for part in voice.phonemize(text)]
        sounds = SOUNDS.findall(" ".join(correct(text, phonemes, fixes)))
        # A voz lê «de la» e «o sută» de uma vez.
        words = re.findall(r"de la|o sută|[^\W\d_]+(?:-[^\W\d_]+)*|\d+", text.lower())
        if len(words) == len(sounds):
            pairs = zip(words, sounds)
        else:
            words = text.lower().split()
            words = [match.group() for word in words if (match := WORD.search(word))]
            if len(words) != len(sounds):
                apart.append(text)
                continue
            pairs = zip(words, sounds)
        for word, sound in pairs:
            found.setdefault((word, sound), text)
    return found, apart


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    index = json.loads((HOME / "out/index.json").read_text("utf-8"))
    texts = list(dict.fromkeys(item["spoken"] for item in index))
    found, apart = readings(texts)
    cache = json.loads(CACHE.read_text("utf-8")) if CACHE.exists() else {}
    forms: dict[str, set[int]] = {}

    def learn(answer: dict[str, list[int]]) -> None:
        for form, places in answer.items():
            forms.setdefault(form, set()).update(places)

    for answer in cache.values():
        learn(answer)
    # Primeiro o vocabulário: a tabela de cada palavra traz já as suas outras formas.
    taught = " ".join(
        item["target"].lower()
        for path in sys.argv[1:]
        for file in sorted(Path(path).rglob("vocab.json"))
        for item in json.loads(file.read_text("utf-8"))
    )
    spoken = {word for word, sound in found if compare(word, sound, {}) == "desconhecido"}
    asked = [word for word in dict.fromkeys(WORD.findall(taught)) if word in spoken]
    for word in [*asked, *sorted(spoken)]:
        if word in cache or (word not in asked and word in forms) or " " in word:
            continue
        cache[word] = look_up(word)
        learn(cache[word])
        CACHE.write_text(json.dumps(cache, ensure_ascii=False), "utf-8")

    known = {form: sorted(places) for form, places in forms.items()}
    results: dict[str, list[str]] = {}
    for (word, sound), text in sorted(found.items()):
        result = compare(word, sound, known)
        places = known.get(word, [])
        right = " ".join(word[:p] + word[p].upper() + word[p + 1 :] for p in places)
        fix = suggest(word, sound, places[0]) if result == "errado" else ""
        results.setdefault(result, []).append(f"{word}\t{sound}\t{right}\t{fix}\t{text!r}")
    for result in ("errado", "dúvida", "desconhecido"):
        lines = results.get(result, [])
        print(f"\n{result}: {len(lines)}", *lines, sep="\n")
    print(f"\ncerto: {len(results.get('certo', []))}")
    print(f"\ntextos por comparar: {len(apart)}", *map(repr, apart), sep="\n")


if __name__ == "__main__":
    main()
