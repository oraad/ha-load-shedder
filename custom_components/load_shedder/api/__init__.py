"""
API package for load_shedder.

Exception hierarchy:
    LoadShedderApiClientError (base)
    ├── LoadShedderApiClientCommunicationError (network/timeout)
    │   └── LoadShedderApiClientRateLimitError (429, carries retry_after)
    └── LoadShedderApiClientAuthenticationError (401/403)

The coordinator maps them onto ConfigEntryAuthFailed and UpdateFailed; nothing else
in the integration imports this package.
"""

from .client import (
    FAN_SPEEDS,
    LoadShedderApiClient,
    LoadShedderApiClientAuthenticationError,
    LoadShedderApiClientCommunicationError,
    LoadShedderApiClientError,
    LoadShedderApiClientRateLimitError,
)

__all__ = [
    "FAN_SPEEDS",
    "LoadShedderApiClient",
    "LoadShedderApiClientAuthenticationError",
    "LoadShedderApiClientCommunicationError",
    "LoadShedderApiClientError",
    "LoadShedderApiClientRateLimitError",
]
