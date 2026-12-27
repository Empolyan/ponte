# Gerar o áudio

O áudio do curso é gerado neste repositório com o [Piper](https://github.com/OHF-Voice/piper1-gpl) (GPL). O programa e a voz ficam em `.audio/`, que não vai para o GitHub, e nunca entram na app.

## Instalar (uma vez)

Precisa de Python 3.13. A partir da raiz do projeto:

```sh
python -m venv .audio/venv
.audio/venv/Scripts/python -m pip install piper-tts==1.9.2 lameenc==1.9.0
```

A voz romena são dois ficheiros, para guardar em `.audio/voices/`: `ro_RO-mihai-medium.onnx` (63 MB) e `ro_RO-mihai-medium.onnx.json`, desta [pasta no Hugging Face](https://huggingface.co/rhasspy/piper-voices/tree/main/ro/ro_RO/mihai/medium). É CC0.

## Usar

```sh
pnpm audio ro packages/content/courses/ro/pt-PT/a1
```

Gera em `.audio/out/` tudo o que se ouve no nível, unidades e exame, à velocidade normal: o «Devagar» é a app que o faz. O `index.json` diz o ficheiro de cada texto. Também aceita uma só unidade ou um `.txt` com um texto por linha. O nome de cada ficheiro vem do que se diz, da voz e das correções de pronúncia: o que não mudou não se gera outra vez.

Todos os sons ficam com o mesmo volume médio. As linhas de uma lista e as reticências leem-se com uma pausa.

## Corrigir a pronúncia

`packages/content/languages/<língua>/pronunciation.json` tem duas listas:

- `stress`: palavras em que a voz acentua a sílaba errada, com os sons certos na notação do espeak (`ˈ` antes da vogal acentuada). Só muda o acento, e o «i» ou «u» que ele torna vogal. Se uma correção não encontrar a palavra, a geração para com um erro.
- `say`: o que se lê de outra maneira, como «1 mai» («întâi mai») ou «20 lei» («douăzeci de lei»). Os números que a voz não sabe concordar entram aqui, um a um.

Para encontrar os acentos errados em romeno, depois de `pnpm audio`:

```sh
.audio/venv/Scripts/python tools/audio/stress_ro.py packages/content/courses/ro/pt-PT/a1
```

Compara cada palavra com o dexonline e propõe a correção. Mostra à parte as palavras com dois acentos possíveis e as que o dicionário não tem, para decidir à mão. Pede uma palavra de cada vez, com pausas, e guarda as respostas: a primeira vez num nível demora cerca de uma hora.

Depois de mudar as listas, corre outra vez `pnpm audio`: só refaz os sons dessas palavras.

Testes: `.audio/venv/Scripts/python -m unittest discover tools/audio`.
