# Examples

Entity IDs below assume a site named **Home** and loads named **Water heater**, **Air conditioner** and **Pool pump**. Home Assistant builds IDs from the names, so adjust them to yours (**Settings** → **Devices & services** → **Load Shedder**).

The easiest dashboard is the Load Shedder household card. The standard-card example further down is an alternative if you want your own layout.

## Household card

Add it from the card picker (**Load Shedder household**), or paste YAML. The `site` value is a device ID; in the visual editor you pick the site from a list instead of typing it.

```yaml
type: custom:load-shedder-household-card
site: 0123456789abcdef0123456789abcdef
title: Power
show_generators: false
```

With one site you can leave out `site`. See [Configuration](CONFIGURATION.md#household-card) for all options.

## Household dashboard view

Large text, few controls: the supply, the battery runtime, then one tile per load with its status and an override select. Styling is inline in the YAML.

Paste it into a dashboard: open the dashboard, three dots → **Edit dashboard** → three dots → **Raw configuration editor**, and replace the `views:` list with the YAML below (or add its single item to your existing list).

```yaml
views:
  - title: Power
    path: power
    type: sections
    max_columns: 2
    sections:
      - type: grid
        cards:
          - type: heading
            heading: Power right now
            heading_style: title
          - type: tile
            entity: sensor.home_supply_source
            name: Powered by
            vertical: true
            card_mod:
              style: |
                ha-card { --tile-info-primary-font-size: 2rem; } /* example variable; check your card-mod and theme */
          - type: tile
            entity: sensor.home_battery_runtime
            name: Battery lasts about
            vertical: true
          - type: tile
            entity: select.home_pause
            name: Pause shedding
            vertical: true
      - type: grid
        cards:
          - type: heading
            heading: My loads
            heading_style: title
          - type: tile
            entity: sensor.water_heater_status
            name: Water heater
            icon: mdi:water-boiler
            state_content:
              - state
              - reason_text
            vertical: false
          - type: tile
            entity: select.water_heater_override
            name: Water heater
            hide_state: false
            features:
              - type: select-options
          - type: tile
            entity: sensor.air_conditioner_status
            name: Air conditioner
            icon: mdi:air-conditioner
            state_content:
              - state
              - reason_text
          - type: tile
            entity: select.air_conditioner_override
            name: Air conditioner
            features:
              - type: select-options
          - type: tile
            entity: sensor.pool_pump_status
            name: Pool pump
            icon: mdi:pool
            state_content:
              - state
              - reason_text
          - type: tile
            entity: select.pool_pump_override
            name: Pool pump
            features:
              - type: select-options
```

Notes:

- `card_mod` (the `style:` lines) is optional. It is a frontend plugin you install separately and add as a Lovelace resource, and the CSS variable shown is only an example; remove those lines for the plain look. Tile cards already show large state text on touch screens.
- The status `reason_text` attribute reads like "its permission is off" or "battery 38 %, below 40 %". `reason` holds the key. The attribute `eta` (expected at) shows when a load may return.
- Loads that do not allow overrides have no override select; delete that tile for them.
- Use an `entities` card instead if you prefer a compact list:

```yaml
type: entities
title: My loads
entities:
  - entity: sensor.water_heater_status
  - entity: select.water_heater_override
  - entity: sensor.air_conditioner_status
  - entity: select.air_conditioner_override
```

## Automation on the `load_shedder_action` event

Every shed, restore, override, lockout, pause and generator action fires `load_shedder_action`. Its data contains `kind`, `entry_id`, `name`, optional `load_id`, `tier_id` and `source_id`, `reason` (a key such as `overload` or `battery_band`), `reason_params` and `monitor_only`. The `kind` is one of `shed`, `restore`, `override`, `override_refused`, `override_cleared`, `lockout`, `lockout_cleared`, `pause`, `resume`, `monitor_only`, `release_all`, `cancel_release`, `generator_start`, `generator_stop`, `generator_failed`, `generator_request` or `failed_cleared`. While the site is watch-only the same events fire with `monitor_only: true` (the logbook then says "would shed"), so this is also a good way to preview.

Notify when a load is shed (real shedding only):

```yaml
automation:
  - alias: Tell me when a load is shed
    triggers:
      - trigger: event
        event_type: load_shedder_action
        event_data:
          kind: shed
          monitor_only: false
    actions:
      - action: notify.notify
        data:
          title: "{{ trigger.event.data.name }} was switched off"
          message: >-
            Reason key: {{ trigger.event.data.reason }}
```

Warn when a load is locked out:

```yaml
automation:
  - alias: Warn about a lockout
    triggers:
      - trigger: event
        event_type: load_shedder_action
        event_data:
          kind: lockout
    actions:
      - action: persistent_notification.create
        data:
          title: Load Shedder
          message: "{{ trigger.event.data.name }} is locked out. Check the load, then clear the lockout."
```

You can watch live events in **Developer tools** → **Events** by listening to `load_shedder_action`.

## Other automations

Keep the pool pump on for an hour when guests arrive, from a button or voice assistant:

```yaml
action: load_shedder.override
target:
  entity_id: select.pool_pump_override
data:
  mode: keep_on
  duration: "01:00:00"
```

Pause shedding for two hours (the site entry ID is picked in the action editor):

```yaml
action: load_shedder.pause
data:
  config_entry_id: 01JG3T2Q6Z9K4V8P0N5R7X2M1A
  duration: "02:00:00"
```

Restore everything before you remove the integration (admin):

```yaml
action: load_shedder.release_all
data:
  config_entry_id: 01JG3T2Q6Z9K4V8P0N5R7X2M1A
```
