"""Admin-only buttons that clear a lockout or a failed generator start."""

from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.entity import LoadShedderEntity
from homeassistant.components.button import ButtonEntity
from homeassistant.const import EntityCategory
from homeassistant.exceptions import Unauthorized

from .entity import LoadShedderButtonEntityDescription

CLEAR_LOCKOUT = LoadShedderButtonEntityDescription(
    key="clear_lockout",
    translation_key="clear_lockout",
    entity_category=EntityCategory.CONFIG,
    entity_registry_enabled_default=False,
    press_fn=lambda coordinator, load_id, user_id: coordinator.async_clear_lockout(load_id, user_id=user_id),
)

CLEAR_FAILED_START = LoadShedderButtonEntityDescription(
    key="clear_failed_start",
    translation_key="clear_failed_start",
    entity_category=EntityCategory.CONFIG,
    entity_registry_enabled_default=False,
    exists_fn=lambda config, source_id: (
        (generator := config.sources[source_id or ""].generator) is not None and generator.output_entity is not None
    ),
    press_fn=lambda coordinator, source_id, user_id: coordinator.async_clear_failed_start(source_id, user_id=user_id),
)


class LoadShedderAdminButton(ButtonEntity, LoadShedderEntity):
    """A button only an administrator, or an automation, may press."""

    entity_description: LoadShedderButtonEntityDescription

    def __init__(
        self,
        coordinator: LoadShedderCoordinator,
        entity_description: LoadShedderButtonEntityDescription,
        subentry_id: str,
    ) -> None:
        """Initialize the button for one source or load."""
        super().__init__(coordinator, entity_description, subentry_id)
        self._target_id = subentry_id

    async def async_press(self) -> None:
        """
        Run the action when no user pressed it or an administrator did.

        Raises:
            Unauthorized: A user who is not an administrator pressed the button.

        """
        user_id = self._context.user_id if self._context is not None else None
        if user_id is not None:
            user = await self.hass.auth.async_get_user(user_id)
            if user is None or not user.is_admin:
                raise Unauthorized(context=self._context, entity_id=self.entity_id)
        await self.entity_description.press_fn(self.coordinator, self._target_id, user_id)
