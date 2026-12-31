# Voice tools for Claude

Two local MCP servers, registered in `.mcp.json`:

| Server | Tools | Based on |
| --- | --- | --- |
| `qwen-tts` | `list_voices`, `generate_speech` | [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) (Apache-2.0) |
| `openvoice` | `convert_voice` | [OpenVoice V2](https://github.com/myshell-ai/OpenVoice) (MIT) |

`generate_speech` reads text aloud in a preset voice. `convert_voice` then gives
that recording the voice of a reference clip. Use a real person's voice only with
their permission. Audio is saved in `tts-output/`, which git ignores.

## Setup

Needs [uv](https://docs.astral.sh/uv/). Install both environments once before
starting Claude Code. They include PyTorch, so a first install can be too slow
for Claude's startup limit:

```bash
uv sync --script tools/qwen-tts/server.py
```

```bash
uv sync --script tools/openvoice/server.py
```

Then run `claude` in this folder and approve the two servers. The models (about
2.6 GB) download on first use.

## Limits

- Qwen3-TTS does not support Arabic.
- Without a GPU, 5 seconds of speech took about 20 seconds to generate on 4 CPU
  cores.
- Settings: `QWEN_TTS_MODEL` (a CustomVoice model), `QWEN_TTS_OUTPUT_DIR`,
  `OPENVOICE_OUTPUT_DIR`.
