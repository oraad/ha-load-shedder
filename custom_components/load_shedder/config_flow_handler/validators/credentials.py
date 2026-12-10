"""Credential validation for the config flow."""

from typing import TYPE_CHECKING

from custom_components.load_shedder.api import LoadShedderApiClient
from homeassistant.helpers.aiohttp_client import async_get_clientsession

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant


async def validate_credentials(hass: HomeAssistant, username: str, password: str) -> None:
    """
    Test the credentials against the API.

    Args:
        hass: The Home Assistant instance.
        username: The username to validate.
        password: The password to validate.

    Raises:
        LoadShedderApiClientAuthenticationError: If the credentials are rejected.
        LoadShedderApiClientCommunicationError: If the API cannot be reached.
        LoadShedderApiClientError: For any other API failure.

    """
    client = LoadShedderApiClient(
        username=username,
        password=password,
        session=async_get_clientsession(hass),
    )
    await client.async_get_data()


__all__ = ["validate_credentials"]
