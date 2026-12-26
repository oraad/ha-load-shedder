"""The words that name a source's status, shared by role inference in the flows and by the engine."""

from collections.abc import Mapping

_STATUS_WORD_LISTS: Mapping[str, tuple[str, ...]] = {
    "running": ("on", "true", "running", "run", "تعمل", "يعمل", "en marche", "marche"),
    "off": ("off", "false", "stopped", "idle", "stop", "متوقف", "arrêt", "arrêté"),
    "starting": ("starting", "cranking", "warmup", "warm-up", "يبدأ", "démarrage"),
    "connected": (
        "connected",
        "grid",
        "utility",
        "mains",
        "on_grid",
        "on-grid",
        "متصل",
        "connecté",
        "réseau",
        "secteur",
    ),
}


def normal_word(word: str) -> str:
    """
    Put a word in the form the word table uses.

    Returns:
        The word lower-cased and stripped, with spaces and underscores turned into dashes.

    """
    return word.casefold().strip().replace(" ", "-").replace("_", "-")


STATUS_WORDS: Mapping[str, str] = {
    normal_word(word): status for status, words in _STATUS_WORD_LISTS.items() for word in words
}


def status_word(state: str) -> str | None:
    """
    Read a state as a common status word, ignoring case, spaces and underscores.

    Returns:
        The status ("connected", "running", "starting" or "off"), or None when the state is no known word.

    """
    return STATUS_WORDS.get(normal_word(state))
