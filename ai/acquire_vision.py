"""Acquire the optional pinned quantized image encoder."""

import hashlib
import urllib.request

from vision import MODEL, REV


def main():
    digest = "3afdc8bc63b50558d6e5770f5b799bb82455c2311183a2de43803f343a29d917"
    MODEL.parent.mkdir(parents=True, exist_ok=True)
    if MODEL.exists() and hashlib.sha256(MODEL.read_bytes()).hexdigest() == digest:
        return
    tmp = MODEL.with_suffix(".part")
    urllib.request.urlretrieve(
        f"https://huggingface.co/Xenova/dinov2-small/resolve/{REV}/onnx/model_quantized.onnx",
        tmp,
    )
    if hashlib.sha256(tmp.read_bytes()).hexdigest() != digest:
        raise ValueError("Unexpected model checksum")
    tmp.replace(MODEL)


if __name__ == "__main__":
    main()
