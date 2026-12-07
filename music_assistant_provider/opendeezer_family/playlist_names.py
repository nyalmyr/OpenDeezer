"""Playlist title matching, independent of accounts and playback.

Keep every requested word. Public search can return a longer title; personal
collections require equivalent titles. No phonetic guess or playlist-specific
alias table is used.
"""
import re
from .mixer import normalize


def words(title: str) -> tuple[str, ...]:
    # Hyphenation, accents, case and common English plural/decade suffixes.
    text = re.sub(r"\bk[\s-]+pop\b", "kpop", normalize(title))
    tokens = re.findall(r"[^\W_]+", text, re.UNICODE)
    return tuple(t[:-1] if t.endswith("s") and (t[:-1].isdigit() or len(t) > 4)
                 else t for t in tokens)


def equivalent(left: str, right: str) -> bool:
    a, b = words(left), words(right)
    return bool(a and b) and (sorted(a) == sorted(b) or "".join(a) == "".join(b))


def catalog_rank(query: str, title: str) -> float:
    if equivalent(query, title):
        return 2.0
    a, b = set(words(query)), set(words(title))
    # Single-word requests still match a complete word, never a substring.
    # Missing words must not silently change the requested work or year.
    if a and a <= b and len(a) / max(len(b), 1) >= .35:
        return 1.0 + len(a) / max(len(b), 1)
    return 0.0


def decade_query(title: str) -> str:
    """One catalog retry for decade titles (e.g. 2010 -> 2010s)."""
    return re.sub(r"\b((?:19|20)\d0)\b(?!s)", r"\1s", title)
