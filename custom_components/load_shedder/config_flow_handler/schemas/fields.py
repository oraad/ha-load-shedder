"""Building blocks shared by the subentry schemas."""

from typing import Any, Literal

import probatio

from custom_components.load_shedder.config_flow_handler.validators.limits import Limit
from homeassistant import data_entry_flow
from homeassistant.helpers import selector


def suggested(key: str, current: Any, *, visible: Any = None) -> probatio.Optional:
    """
    Build an optional field that suggests the current value, so the user can still clear it.

    Returns:
        The marker; without a suggestion when ``current`` is None. With ``visible`` the field is shown only while the
        other field's value matches.

    """
    description = {"suggested_value": current} if current is not None else None
    if visible is None:
        return probatio.Optional(key, description=description)
    return data_entry_flow.Optional(key, description=description, visible=visible)


def defaulted(key: str, current: Any, fallback: Any, *, visible: Any = None) -> probatio.Optional:
    """
    Build an optional field that falls back to a default when left empty.

    Returns:
        The marker with ``current`` as its default, or ``fallback`` when there is none; shown only while ``visible``
        matches, when given.

    """
    default = fallback if current is None else current
    if visible is None:
        return probatio.Optional(key, default=default)
    return data_entry_flow.Optional(key, default=default, visible=visible)


def number(
    minimum: float,
    maximum: float,
    unit: str | None = None,
    step: float | Literal["any"] = 1,
    mode: selector.NumberSelectorMode = selector.NumberSelectorMode.BOX,
) -> selector.NumberSelector:
    """
    Build a number selector.

    Returns:
        The selector.

    """
    config = selector.NumberSelectorConfig(min=minimum, max=maximum, step=step, mode=mode)
    if unit is not None:
        config["unit_of_measurement"] = unit
    return selector.NumberSelector(config)


def number_of(
    limit: Limit, mode: selector.NumberSelectorMode = selector.NumberSelectorMode.BOX
) -> selector.NumberSelector:
    """
    Build a number selector from a limits table entry.

    Returns:
        The selector; a limit without a maximum has no upper bound.

    """
    config = selector.NumberSelectorConfig(min=limit.min, step=limit.step, mode=mode)
    if limit.max is not None:
        config["max"] = limit.max
    if limit.unit is not None:
        config["unit_of_measurement"] = limit.unit
    return selector.NumberSelector(config)


def duration() -> selector.DurationSelector:
    """
    Build a duration selector without a day field.

    Returns:
        The selector.

    """
    return selector.DurationSelector(selector.DurationSelectorConfig(enable_day=False))


def choice(options: list[str], translation_key: str) -> selector.SelectSelector:
    """
    Build a dropdown of translated options.

    Returns:
        The selector.

    """
    return selector.SelectSelector(
        selector.SelectSelectorConfig(
            options=options, translation_key=translation_key, mode=selector.SelectSelectorMode.DROPDOWN
        )
    )


def entity(
    domain: str | list[str], device_class: str | list[str] | None = None, *, multiple: bool = False
) -> selector.EntitySelector:
    """
    Build an entity selector limited to domains and device classes.

    Returns:
        The selector.

    """
    config = selector.EntitySelectorConfig(domain=domain, multiple=multiple)
    if device_class is not None:
        config["device_class"] = device_class
    return selector.EntitySelector(config)


def members(options: list[selector.SelectOptionDict], *, multiple: bool = False) -> selector.SelectSelector:
    """
    Build a dropdown of sources by id and name.

    Returns:
        The selector.

    """
    return selector.SelectSelector(
        selector.SelectSelectorConfig(options=options, multiple=multiple, mode=selector.SelectSelectorMode.DROPDOWN)
    )


def state_map() -> selector.ObjectSelector:
    """
    Build a free-form selector for a state map (entity state to value).

    Returns:
        The selector.

    """
    return selector.ObjectSelector()


def input_sensor() -> selector.EntitySelector:
    """
    Build the picker of the sensor that tells whether a shared inverter input is live.

    Returns:
        The selector; it offers voltage sensors and binary sensors only.

    """
    return selector.EntitySelector(
        selector.EntitySelectorConfig(
            filter=[
                selector.EntityWithDeviceFilterSelectorConfig(domain="sensor", device_class="voltage"),
                selector.EntityWithDeviceFilterSelectorConfig(domain="binary_sensor"),
            ]
        )
    )
