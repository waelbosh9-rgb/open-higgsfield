# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = [
#   "MyShell-OpenVoice @ git+https://github.com/myshell-ai/OpenVoice@74a1d147b17a8c3092dd5430504bd83ef6c7eb23",
#   "huggingface-hub",
#   "mcp>=1.10,<2",
#   "setuptools<81",
#   "soundfile",
#   "torch==2.8.0",
#   "torchaudio==2.8.0",
# ]
#
# [tool.uv]
# # OpenVoice pins 2022-era versions without wheels for current Pythons, and
# # pulls in a web UI and transcription stack this server never imports.
# override-dependencies = [
#   "librosa>=0.10,<0.12",
#   "numpy>=1.26,<2.6",
#   "gradio ; sys_platform == 'never'",
#   "faster-whisper ; sys_platform == 'never'",
#   "whisper-timestamped ; sys_platform == 'never'",
# ]
# ///
"""MCP server that lets Claude change the voice in a recording with OpenVoice V2."""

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

OUTPUT_DIR = Path(os.environ.get("OPENVOICE_OUTPUT_DIR") or "tts-output").resolve()
MODEL_REPO = "myshell-ai/OpenVoiceV2"
MODEL_REVISION = "f36e7edfe1684461a8343844af60babc2efbb727"
MAX_SOURCE_SECONDS = 300
MAX_REFERENCE_SECONDS = 120

mcp = FastMCP("openvoice")
_lock = threading.Lock()
_converter = None


def _load():
    """Load the converter once, on first use, so the server itself starts quickly."""
    global _converter
    if _converter is None:
        import torch
        from huggingface_hub import hf_hub_download
        from openvoice.api import ToneColorConverter

        config = hf_hub_download(MODEL_REPO, "converter/config.json", revision=MODEL_REVISION)
        checkpoint = hf_hub_download(MODEL_REPO, "converter/checkpoint.pth", revision=MODEL_REVISION)
        converter = ToneColorConverter(config, device="cuda:0" if torch.cuda.is_available() else "cpu")
        converter.load_ckpt(checkpoint)
        _converter = converter
    return _converter


def _check(name: str, value: str, max_seconds: int) -> str:
    import librosa

    path = Path(value).expanduser().resolve()
    if not path.is_file():
        raise ValueError(f"{name} not found: {path}")
    seconds = librosa.get_duration(path=str(path))
    if not 1 <= seconds <= max_seconds:
        raise ValueError(f"{name} is {seconds:.1f}s long; it must be between 1 and {max_seconds}s")
    return str(path)


@mcp.tool()
async def convert_voice(source_audio: str, reference_audio: str) -> dict:
    """Re-voice source_audio so it sounds like the speaker in reference_audio.

    Both are paths to local audio files. The words and timing come from
    source_audio, for example a WAV from qwen-tts generate_speech; the voice
    comes from reference_audio, ideally 5 to 30 seconds of one clean speaker.
    Saves a WAV file with OpenVoice's inaudible watermark and returns its path.
    Only use a real person's voice with that person's permission.
    """

    def run():
        # stdout carries the MCP protocol, and the audio libraries print to it.
        with _lock, contextlib.redirect_stdout(sys.stderr):
            source = _check("source_audio", source_audio, MAX_SOURCE_SECONDS)
            reference = _check("reference_audio", reference_audio, MAX_REFERENCE_SECONDS)
            converter = _load()
            started = time.monotonic()
            OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
            path = OUTPUT_DIR / f"{time.strftime('%Y%m%d-%H%M%S')}-converted-{uuid.uuid4().hex[:6]}.wav"
            converter.convert(
                audio_src_path=source,
                src_se=converter.extract_se(source),
                tgt_se=converter.extract_se(reference),
                output_path=str(path),
                message="@MyShell",
            )
            return {"path": str(path), "conversion_seconds": round(time.monotonic() - started, 1)}

    return await anyio.to_thread.run_sync(run)


if __name__ == "__main__":
    mcp.run()
