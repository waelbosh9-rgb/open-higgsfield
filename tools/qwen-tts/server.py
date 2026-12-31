# /// script
# requires-python = ">=3.10,<3.14"
# dependencies = [
#   "qwen-tts @ git+https://github.com/QwenLM/Qwen3-TTS@022e286b98fbec7e1e916cb940cdf532cd9f488e",
#   "mcp>=1.10,<2",
#   "torch==2.8.0",
#   "torchaudio==2.8.0",
# ]
# ///
"""MCP server that lets Claude generate speech with a local Qwen3-TTS model."""

import contextlib
import os
import sys
import threading
import time
import uuid
from pathlib import Path

import anyio
from mcp.server.fastmcp import FastMCP

# Plain HTTPS downloads: the Xet hosts are often blocked, and then stall.
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")

MODEL_ID = os.environ.get("QWEN_TTS_MODEL") or "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice"
OUTPUT_DIR = Path(os.environ.get("QWEN_TTS_OUTPUT_DIR") or "tts-output").resolve()
MAX_CHARS = 2000

mcp = FastMCP("qwen-tts")
_lock = threading.Lock()
_model = None


def _load():
    """Load the model once, on first use, so the server itself starts quickly."""
    global _model
    if _model is None:
        import torch
        from qwen_tts import Qwen3TTSModel

        if torch.cuda.is_available():
            device, dtype = "cuda:0", torch.bfloat16
        else:
            device, dtype = "cpu", torch.float32
        _model = Qwen3TTSModel.from_pretrained(MODEL_ID, device_map=device, dtype=dtype)
    return _model


def _exclusive(fn):
    # stdout carries the MCP protocol, and the TTS libraries print to it.
    with _lock, contextlib.redirect_stdout(sys.stderr):
        return fn(_load())


@mcp.tool()
async def list_voices() -> dict:
    """List the speakers and languages the loaded Qwen3-TTS model supports."""
    return await anyio.to_thread.run_sync(
        _exclusive,
        lambda m: {
            "model": MODEL_ID,
            "speakers": m.get_supported_speakers(),
            "languages": m.get_supported_languages(),
        },
    )


@mcp.tool()
async def generate_speech(text: str, speaker: str = "ryan", language: str = "auto") -> dict:
    """Turn text into speech and save it as a WAV file. Returns the file path.

    Slow without a GPU: the audio can take several times its own length to
    generate, and the first call also downloads (about 2.5 GB) and loads the
    model. Call list_voices for the valid speakers and languages.
    """
    if not text.strip():
        raise ValueError("text is empty")
    if len(text) > MAX_CHARS:
        raise ValueError(f"text is {len(text)} characters; split it into parts of at most {MAX_CHARS}")

    def run(model):
        import soundfile as sf

        started = time.monotonic()
        wavs, rate = model.generate_custom_voice(text=text, speaker=speaker, language=language)
        OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
        path = OUTPUT_DIR / f"{time.strftime('%Y%m%d-%H%M%S')}-{speaker.lower()}-{uuid.uuid4().hex[:6]}.wav"
        sf.write(path, wavs[0], rate)
        return {
            "path": str(path),
            "audio_seconds": round(len(wavs[0]) / rate, 2),
            "generation_seconds": round(time.monotonic() - started, 1),
        }

    return await anyio.to_thread.run_sync(_exclusive, run)


if __name__ == "__main__":
    mcp.run()
