"""Fetch the pinned public model, verify both SHA-256 digests, then publish its revision."""

import hashlib
import urllib.request
from pathlib import Path

from engine import REVISION, ROOT


def main():
    directory = ROOT / ".local/model"
    directory.mkdir(parents=True, exist_ok=True)
    files = [
        (
            "onnx/model_quantized.onnx",
            "model.onnx",
            "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
        ),
        (
            "tokenizer.json",
            "tokenizer.json",
            "da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0",
        ),
    ]
    for source, name, digest in files:
        target = directory / name
        if (
            target.exists()
            and hashlib.sha256(target.read_bytes()).hexdigest() == digest
        ):
            continue
        tmp = Path(str(target) + ".part")
        urllib.request.urlretrieve(
            f"https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/{REVISION}/{source}",
            tmp,
        )
        if hashlib.sha256(tmp.read_bytes()).hexdigest() != digest:
            raise ValueError("Model artifact checksum mismatch")
        tmp.replace(target)
    (directory / "revision").write_text(REVISION, encoding="ascii")


if __name__ == "__main__":
    main()
