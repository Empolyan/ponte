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
pnpm audio ro packages/content/courses/ro/pt-PT/a1/unit-01
```

Gera em `.audio/out/` tudo o que se ouve na unidade, normal e devagar, e um `index.json` com o ficheiro de cada texto. Também aceita um `.txt` com um texto por linha. O nome de cada ficheiro vem do texto, da voz, da velocidade e das correções de pronúncia: o que não mudou não se gera outra vez.

## Corrigir a pronúncia

`packages/content/languages/<língua>/pronunciation.json` tem as palavras em que a voz acentua a sílaba errada, com os sons certos na notação do espeak (`ˈ` antes da vogal acentuada). Só muda o acento. Se uma correção não encontrar a palavra, a geração para com um erro.

O acento certo confirma-se no dexonline: as páginas marcam a vogal acentuada com `<span class="tonic-accent">`.

Testes da correção: `python -m unittest discover tools/audio`.
