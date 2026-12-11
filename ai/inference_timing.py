"""Attribute CPU inference time to the calling request across FastAPI's thread pool."""

from contextlib import contextmanager
from contextvars import ContextVar
from time import perf_counter

durations = ContextVar("inference_durations", default=None)


@contextmanager
def measure_inference():
    started = perf_counter()
    try:
        yield
    finally:
        current = durations.get()
        if current is not None:
            current.append(perf_counter() - started)
