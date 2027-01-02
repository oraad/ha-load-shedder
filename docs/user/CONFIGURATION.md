# Configuration Reference

All settings live in admin screens: **Settings** → **Devices & services** → **Load Shedder**. Sources, input groups, tiers and loads are sub-entries added with the buttons on the integration card. Site settings are under **Configure**. Site options, tiers, loads, sources and input groups can also be edited on the **Settings** tab of the admin page (see [Settings tab: sources and input groups](#settings-tab-sources-and-input-groups) and the README's _Admin panel_ section), with one **Save** for all changes. Nothing here is an entity, and household users cannot reach it.

Order: sources → (input groups) → tiers → loads.

## Site setup and options

Setup asks for a **site name**, then lists the sources it found (from the Energy dashboard and from sensor names, including a generator) for you to tick.

**Configure** options:

| Option                  | Default            | Description                                                                                                                   |
| ----------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Monitor only            | **On** after setup | Nothing is switched. Statuses and the logbook say "would shed". Turn it off once you trust the plan.                          |
| Safety margin           | 0 W                | Extra watts kept free below a limit. The 90 % target is already a margin.                                                     |
| Nominal voltage         | by country         | 230 V; Lebanon 220 V; US, Canada, Mexico 120 V; Japan 100 V; Taiwan 110 V. Turns amps into watts.                             |
| Battery floor           | 20 %               | While the battery supplies the house and its charge is below this, every tier is shed.                                        |
| Notify                  | none               | Notify services that receive alerts.                                                                                          |
| Override durations      | 60, 120 minutes    | Choices on the load override select.                                                                                          |
| Pause durations         | 60, 120 minutes    | Choices on the site pause select.                                                                                             |
| House load: source      | not used           | Measured by a sensor, derived from the supply, or the sum of the managed loads.                                               |
| House load: sensor      | -                  | Required when the source is "Measured". Used for the generator conditions and as a fallback when a source has no flow sensor. |
| Restore gap             | 30 s               | Time between two restores. At least twice the source sensor's measured update interval.                                       |
| Settle time             | 5 s                | Wait for a fresh reading after a switch.                                                                                      |
| Slow sensor warning     | 5 s                | Warn when a flow sensor of a strict cap updates slower than this.                                                             |
| Notification rate limit | 3600 s             | Minimum time between two notifications of one type for the same load, source or site.                                         |

## Power sources

Kinds: **grid**, **generator** (both external, protected by a limit), **battery** (at most one per site) and **solar**. Every source is optional.

### Adding and editing a source

**Add power source** shows a menu of the kinds, then one form with the name, the sensors (pre-filled with suggestions from the Energy dashboard and from sensor names), and for grid and generator the breaker size in amps and a "Shares an inverter input with" choice. A generator also asks "Can Load Shedder start it?" (default off). A check screen shows what each sensor was taken as, with its live reading, and lets you tick **Reverse the power direction** (or **Reverse the battery power direction**) for a sensor with the wrong sign.

**Edit** (pencil icon) opens a menu; each topic is its own page and nothing is saved until you choose **Save**. Closing the dialog saves nothing.

| Topic             | Contents                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Name and sensors  | The add form again. A sensor that was already there keeps its role and settings.                                                                             |
| Shared input      | Which input group the source belongs to, or none. Leaving a group of two deletes it; its input sensor goes back to each source.                              |
| Breaker limit     | The full [breaker cap](#breaker-cap) settings. Leaving both limits empty means no cap.                                                                       |
| Generator control | Start output and mode, starting state, start and stop conditions, quiet hours, timings, household access (generator only).                                   |
| Advanced          | Thresholds, maximum ages, direction, status state map, hint sensor, nominal and minimum voltage, power factor (battery: direction, capacity, inverter data). |

### How to tell the source works (grid, generator)

When you add a source, Load Shedder picks the role of each sensor from its type, so you only choose sensors. A power sensor becomes the flow, a voltage sensor or a binary sensor shows the line is live, a status sensor gets a state map (you only choose the meaning of states it does not recognise). A status state the map does not list is still read when it is a common word such as "Running", "Off" or "On grid", in any letter case. A hint is never inferred; add one under **Advanced**. At least one is needed (except in a shared input, below):

| Evidence                     | Use                                                                                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Power flow**               | A power (W, kW) or current (A, mA) sensor on the source. Carries load above the threshold (default 50 W or 0.2 A). Direction can be reversed. |
| **Line voltage or presence** | A voltage sensor with a threshold, or a binary or text sensor with the "on" states. Shows the line is live.                                   |
| **Status**                   | A sensor, select or binary sensor, with a state map to `connected`, `running`, `starting` or `off`.                                           |
| **Hint**                     | A weaker clue with the same state map. A hint never raises a limit by itself and its map is informational. A status map counts as evidence.   |

Each evidence has a **maximum age** (default 120 s); it applies to numeric readings (power, current, voltage): an older one counts as stale. On/off and state sensors (binary, position, status) are pushed on change and never age out, so status and position sensors have no maximum age setting; only `unavailable` or `unknown` makes them unreadable. Loss reacts in 2 s; presence settles in 30 s. Strongest evidence wins: flow, then position, line voltage, status, hint. A unit that is not W, kW, A, mA, V or % is rejected and raises a repair issue. The next step shows live interpreted values ("flow now") so you can check signs and units.

### Breaker cap

<a id="breaker-cap"></a>

| Option                         | Default | Description                                                                               |
| ------------------------------ | ------- | ----------------------------------------------------------------------------------------- |
| Breaker size (A)               | empty   | On the add form: the only cap field. Empty means no cap; a value turns the cap on.        |
| Maximum current / power        | -       | Breaker rating in A and/or W. Each is checked independently. Leave both empty for no cap. |
| Target                         | 90 %    | Load Shedder keeps the load under this share of the limit.                                |
| Profile                        | strict  | See below.                                                                                |
| Allowed overload / allowed for | -       | Tolerant only: percent over the target and seconds. Both required.                        |
| Inverter enforces the limit    | off     | See below.                                                                                |
| Inverter limit entity          | -       | A number entity holding the inverter's limit.                                             |

**Strict (default)** sheds as soon as a fresh reading or the running estimate exceeds the target. It is the right choice when the breaker is old or unknown: old breakers drift, hot enclosures derate them by about 6 % per 10 °C above 30 °C, and electronic limiters cut exactly at the rating.

**Tolerant** lets you enter an allowed overload and its duration. Use it only for a standard breaker whose curve you know. The cap itself is still never tolerated.

**Fast meter.** The integration measures the real update interval of each sensor. When a strict cap's flow sensor updates slower than 5 s, setup warns you. Use a meter that updates about once a second (for example a Shelly Pro EM), or let the inverter enforce the cap. Between readings Load Shedder keeps a running estimate: the last reading plus the loads it switched itself.

**Inverter-enforced cap.** If the inverter holds the source at its cap and covers the rest from the battery (peak shaving, input current limit), tick the box. The guard then protects the battery and the loads wired before the inverter, not the breaker.

### Voltage

Used to turn amps into watts, in this order of preference:

1. **Current sensor** for the source: amps are measured, never estimated.
2. **Voltage sensor**: live voltage.
3. **Nominal voltage** (defaults to the site's) and **lowest voltage** (default 85 % of nominal).

Conversions are conservative: amps from watts use the lowest plausible voltage and a power factor of 0.85 (editable); watts from amps use the nominal or live voltage and a power factor of 1. The lowest voltage must not exceed the nominal voltage.

### Battery

Choose a **state-of-charge sensor** (%) **or** a **voltage sensor** (V, for lead-acid; tier bands are then in volts, so presets do not apply), not both. Optional: power and its sign (positive means discharging unless reversed), capacity in kWh or a capacity sensor (used for the battery runtime estimate), the inverter's maximum output and an inverter output sensor.

The inverter's maximum output is either a number (in the admin panel, in kW) or a **limit sensor**, a power sensor (W, kW or MW) that reports the limit and may change over time. Load Shedder uses the sensor's reading while it is a positive number; when the sensor is unavailable or reads zero or less, it uses the entered maximum output instead, and with neither it applies no limit that cycle. In the admin panel the **Inverter** card has a choice between **Enter a number** and **Use a sensor**. When Home Assistant already has a sensor that fits, a suggestion appears under the empty field and **Use it** fills the field. Without a limit the card warns that Load Shedder cannot protect the inverter from overload.

### Solar

One or more power sensors; their readings are added up. Used for the solar surplus and tier surplus gates.

### Generator control

Available on a generator with a start output. A generator started by hand or by its own controller needs none of these settings: leave "Can Load Shedder start it?" off when adding, and Load Shedder only watches it. To add control later, use Edit → Generator control. The household cannot start a generator unless you allow it.

| Section                | Options                                                                                                                                                                                                                                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start output           | A `switch`, `input_boolean`, `button`, `input_button` or `script`. **Hold** keeps it on while running (switch or toggle helper only). **Pulse** presses it once.                                                                                                                                                                            |
| Starting state         | Optional entity with a state map to starting, running, connected or off. Warm-up (default 60 s) delays restores after the generator connects.                                                                                                                                                                                               |
| Start conditions       | Battery below, house load above, or a permission entity (`binary_sensor`, `input_boolean` or `switch`) on. Any enabled condition that holds starts the generator.                                                                                                                                                                           |
| Stop conditions        | Battery above, house load below, or another source (for example the grid) connected again.                                                                                                                                                                                                                                                  |
| Quiet hours            | From and until (local time, may cross midnight), with stricter start thresholds (battery below, load above) during them.                                                                                                                                                                                                                    |
| Timings                | Minimum run 30 min; maximum run off; cool-down 180 s; rest before a new start (0); failed start after 90 s; failed stop 5 min after the stop and cool-down.                                                                                                                                                                                 |
| Household may start it | Off by default. Lets non-admin users start and stop it with `load_shedder.generator_start` / `generator_stop`. Quiet hours, run times, rest and failures still apply. The household card's Start/Stop buttons depend on this switch, administrators included; administrators can still use the actions from Developer tools or automations. |

Failures (failed start, run, or stop) raise a notification and a repair issue. The generator is not started again until you clear it: repair flow, **Clear failed start** button (disabled by default) or `load_shedder.clear_failed_start`. The inverter's own low-battery generator start stays in firmware and works without Home Assistant.

### Settings tab: sources and input groups

The **Settings** tab of the admin page edits sources and input groups next to tiers and loads. Nothing is stored until the one **Save**, and every change is checked by Load Shedder as you go.

- **Add a source.** **+ Add power source** opens the **New power source** page. It asks for the kind, then shows the sensors suggested for it, the breaker size and (grid or generator) "Shares an inverter input with". For a generator, "Load Shedder can start it" reveals the start output. Choose **Work out roles** and the check view lists each sensor with the role it was taken as (power flow, line presence, state of charge and so on) and its live reading. **Reverse direction** flips a sensor with the wrong sign, and notes explain what was ignored or what could not be told apart. Change the sensors and the roles are marked stale until you work them out again. **Add to changes** puts the source on the pending list; **Save** writes it.
- **Edit a source.** Open a row to see the same topics as the Edit menu above (name and sensors, shared input, breaker limit, generator control, advanced), where each chosen sensor is a chip with its name and live value, for example "Grid power · 1.2 kW".
- **Shared input.** A source can stay alone, join an existing input group, or form a new one with another source. A new group asks which sensor shows the shared input is live. Where a group has an automatic transfer switch, the editor asks which source is connected in each state of the position sensor.
- **Remove a source.** Removing a source that is still allowed in tiers or a member of an input group lists where it is used and takes it out of them. If a group would be left with one source, the group is removed too, and the prompt says so.
- **Input groups.** **+ Add input group** takes a name, at least two sources, the input sensor, the **Manual** or **Automatic transfer switch** mode, the preferred source for that mode and an optional switch position sensor. Open a row to change any of them.

Sources and groups that Load Shedder rejects show the reason beside the field, and **Save** stays off until every change is valid.

## Input groups

Use when two or more grid or generator sources sit behind one physical input. A source can be in one group only.

Usually you do not add a group yourself. When you add a grid or generator source, the form asks whether it shares an inverter input with another source (pre-answered when their sensors overlap). The group is then created for you, in **Manual** mode (change it under the source's Edit → Shared input). An overlapping voltage or on/off sensor becomes the group's "input present" sensor; an overlapping power or current sensor stays on both sources for measuring only. A source in a group may have no sensors of its own: while the input is live, Load Shedder then assumes the tighter limit.

**Add input group** is one short form: a name, the sources (at least two), and the input sensor. Everything else has a default: **Manual** mode, a threshold for a voltage sensor, "on" as the live state for an on/off sensor, and a maximum age of 120 s. To change them, open the group's pencil icon.

The Edit menu has one page for each topic. Nothing is stored until you choose **Save**; closing the dialog stores nothing, and saving without a change keeps the group exactly as it was.

| Edit page        | Description                                                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------------ |
| Name and sources | The name and the member sources (at least two).                                                        |
| Input sensor     | A voltage sensor (with threshold) or an on/off sensor that shows power reaches the shared input.       |
| Mode             | **Manual**: you move the switch (worst case, default). **ATS**: an automatic transfer switch moves it. |
| Switch position  | Optional. A sensor, then a map that says which member source each of its states means.                 |

The switch position sensor has no maximum age: it is pushed on change and never goes stale.

In **ATS** mode, "Preferred" is the source the switch returns to. If that source leaves the group, the group goes back to **Manual**.

What joining and leaving does to a source's own sensors:

- **Joining a group:** the source gives up its own line sensor if it is the group's input sensor. The group's sensor takes over, so the same sensor is not counted twice.
- **Leaving a group that still has two or more members:** only the link is removed. The source keeps whatever sensors it has. A source left with no sensor at all cannot leave.
- **A group with fewer than two members is deleted.** Its input sensor goes back to each former member as its own line sensor. The group form never lets you drop below two members by itself; to dissolve a group, remove it or take its sources out one by one from their own Edit → Shared input. Deleting the group with the ⋮ menu does the same: each former member gets the input sensor back (a member with its own line sensor keeps that one).
- A source that was deleted but is still named by a group shows as "Removed source" in the choices, so you can take it out.

If the evidence cannot tell which member is connected the supply is **ambiguous**: the tightest cap of the candidates applies, tiers must allow every candidate, nothing is restored. Contradicting evidence raises a repair issue.

## Priority tiers

**Add priority tier** is one form: a name, the level and the allowed sources. It also offers a **Preset** for the battery band when a battery reports a percentage. By default a new tier may run on the grid and generator sources. To change anything else, open the tier's pencil icon.

- **Preset and the battery.** Picking a battery band preset (conservative, balanced or aggressive) also lets the tier run on the battery, because a band on a source that is not allowed would do nothing. This only happens when you left the list of allowed sources as it was pre-filled. If you chose the sources yourself, your choice wins: the form warns once that the band needs the battery, and submitting it again keeps your list.
- **No battery percentage.** If no battery reports a percentage any more, a band is useless. Saving the tier's **Advanced** page then removes the band; the page says so.

The Edit menu has two pages, plus **Save**. Only **Save** stores changes, and saving without a change keeps the tier as it was.

| Edit page               | Option                 | Description                                                                                                                                                  |
| ----------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Name, level and sources | Name, **Level**        | **1 is shed first**; higher levels are kept longer. Each tier has its own level. If level N is shed, every lower level is shed too.                          |
| Name, level and sources | Allowed sources        | The loads of this tier may run on these sources (including the battery). At least one.                                                                       |
| Name, level and sources | Preset                 | Fills the battery band: conservative 25/40, balanced 35/50, aggressive 45/60 %. Picking one adds the battery to the allowed sources (see above).             |
| Advanced                | Battery band           | Shed below X, restore above Y (Y must be higher). Leave both empty to use the preset; "Apply the band on" picks the sources it counts for (default battery). |
| Advanced                | Permission entity      | A `binary_sensor`, `input_boolean` or `schedule`. The tier runs only while it is on. Use it for a utility outage schedule exposed as an entity.              |
| Advanced                | Minimum surplus        | Run only while at least this much solar power is spare.                                                                                                      |
| Advanced                | When readings go stale | **Hold** the loads as they are (default) or **shed** them.                                                                                                   |

## Loads

**Add load** takes two short forms, or three when the shed action needs a value:

1. **The load:** a name, the target entity, the tier and the order in the tier.
2. **What to do when shedding.** Only shown when the entity allows more than "turn off". The value field (a temperature, a preset, an option and so on) shows and hides as you change the action. For an entity that can only be turned off, this step is skipped.
3. **Power:** a power sensor and the rated power. The form also names the other entities of the same device that can be put back (climates, selects, numbers, switches and the like, never a sensor and never another load's entity), such as the climate behind a power switch. They are saved with the load and restored after shedding ("Also restored after shedding: ...").

Everything else has a default (see the table). To change it, open the load's pencil icon. The Edit menu has one page for each topic, plus **Save**. Only **Save** stores changes; closing the dialog stores nothing, and saving without a change keeps the load as it was. If you change the target to an entity of another kind, the action is checked again, and a load never stores an action its entity cannot run.

| Option                 | Where to set it (Edit page) | Default                                                                                               | Description                                                                                                                                                                                                  |
| ---------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Target entity          | Name, target and tier       | -                                                                                                     | The entity to switch. One entity belongs to one load only.                                                                                                                                                   |
| Tier, order            | Name, target and tier       | last in the tier                                                                                      | Within a tier, a lower order is shed first.                                                                                                                                                                  |
| Shed action            | Action when shedding        | turn off                                                                                              | Turn off, or set a lower value; the choices follow the entity (HVAC mode, preset, temperature, operation mode, water temperature, number, option).                                                           |
| Power / current sensor | Power sensors               | -                                                                                                     | Used for the load's size when available.                                                                                                                                                                     |
| Rated power            | Power sensors               | -                                                                                                     | Typical watts while on; always required.                                                                                                                                                                     |
| Surge factor           | Advanced                    | 3 for climate and humidifier; 1 otherwise (a fridge on a plain switch defaults to 1: set it yourself) | Multiplier on the rated power for **admission control**: a load is restored only when headroom covers its start-up draw.                                                                                     |
| Minimum on time        | Advanced                    | 0                                                                                                     | Seconds on before it may be shed again.                                                                                                                                                                      |
| Minimum off time       | Advanced                    | 5 min for climate, water heater                                                                       | Seconds off before it may be restored.                                                                                                                                                                       |
| Related entities       | Advanced                    | the target's device's restorable entities, not other loads' targets                                   | Entities to snapshot and restore with the load (for example the climate behind a power switch). Remove any you do not want restored. Another load's target is never restored here; its own load restores it. |
| Allow manual override  | Advanced                    | on                                                                                                    | Off means the load is installer-locked: no override select exists.                                                                                                                                           |

Before the first shed of an episode the load's state is stored. Restoring re-applies exactly that; a load that was off is not turned on. Snapshots survive restarts. If the target entity is deleted the load becomes **unmanaged** with a repair issue; other loads keep running.

## Restore, lockout and overrides

- **Restore** is strictly ordered: highest tier first, one load at a time, after the policy allows it, its minimum off time has passed, the supply is stable (generator past warm-up) and admission passes. A big load waiting for headroom holds smaller ones behind it. A shed load that you ask to keep on (override **keep on**) is restored even when its tier is held off: requests come first, oldest first, and still wait for the minimum off time, the stagger gap and admission. A request that does not fit (the status says how many watts it needs) is retried at every evaluation and does not hold back other loads. A request ends when the load is restored, when the override ends or is cleared, when the supply changes, or when the guard sheds the load again. The gap is the larger of the restore gap and twice the source sensor's update interval.
- **Lockout:** three guard sheds within 30 minutes of a restore keep the load off until the supply changes or an administrator clears it (repair flow, **Clear lockout** button or `load_shedder.clear_lockout`).
- **Overrides** are refused for a locked-out load, a load that does not allow them, and (keep on) while the battery is at its floor. Overrides do not protect a load from the guard. A shed load that a person turns on becomes a timed override if overrides are allowed, otherwise the load is shed again. A shed load turned on without a person (a device button, an automation) counts as running: policy sheds it again while its tier is still held off, and the guard may shed it under overload. Three foreign reverts within 10 minutes raise "another automation fights Load Shedder".
- **Turn on now** (the household card and page; the override **keep on** on a shed load) asks for the load to come back immediately. It still waits for the minimum off time and for enough room, and the row says which. The keep-on time counts from the press: if it ends before the load can come back, the request ends; if the supply is overloaded the load can be switched off again. Turn on now also works while shedding is paused. **Cancel release** also cancels pending keep-on requests. After the guard sheds a load again, its keep-on override can still run while no request is pending (`turn_on_requested` is `false`): ask again to request the turn-on.
- **Pause** is refused while the battery is at its floor. The battery floor ends overrides and pauses.

## Entity attributes read by the household view

| Entity                        | Attribute             | Meaning                                                                               |
| ----------------------------- | --------------------- | ------------------------------------------------------------------------------------- |
| Load **Status** sensor        | `tier_level`          | The level (number) of the load's priority tier; empty when the tier no longer exists. |
| Load **Status** sensor        | `turn_on_requested`   | `true` while a keep-on request of the household waits to restore this shed load.      |
| Generator state sensor        | `household_may_start` | `true` when "Household may start it" is on.                                           |
| Site **Supply source** sensor | `monitor_only`        | `true` while the site only watches and sheds nothing.                                 |

## Household card

Add the card from the dashboard card picker (**Load Shedder household**), or write it in YAML as `type: custom:load-shedder-household-card`. The visual editor offers all options.

| Option            | Default   | Meaning                                                                                                                                                                      |
| ----------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site`            | first     | The Load Shedder site to show, as a device ID. In the visual editor, choose the site from the device list. With one site you can leave it out; with several, set it.         |
| `title`           | site name | The heading above the card.                                                                                                                                                  |
| `show_generators` | `true`    | Show the generators. Their Start and Stop buttons appear only when the generator's "Household may start it" option is on. Set `false` to hide the generators from this card. |
| `show_pause`      | `true`    | Show the pause control.                                                                                                                                                      |

The card and the sidebar page never show or change thresholds, caps or tiers. They are for the household, not for setup.

## Actions

The admin panel (`/load-shedder-admin`, see the [README](../../README.md#admin-panel)) has buttons for Monitor only, Release all, Cancel release, Clear lockout and Clear failed start. They call the admin actions below, so the logbook entries are the same.

| Action                                            | Who                                                                       | Fields                                                                                               |
| ------------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `load_shedder.override`                           | anyone                                                                    | target load entities; `mode` (`keep_on`/`keep_off`), `duration` or `until_supply_changes` (not both) |
| `load_shedder.clear_override`                     | anyone                                                                    | target load entities                                                                                 |
| `load_shedder.pause`                              | anyone                                                                    | `config_entry_id`, `duration`                                                                        |
| `load_shedder.resume`                             | anyone                                                                    | `config_entry_id`                                                                                    |
| `load_shedder.generator_start` / `generator_stop` | admin, or anyone when "Household may start it" is on; automations allowed | target generator state entity                                                                        |
| `load_shedder.clear_lockout`                      | admin                                                                     | target load entities                                                                                 |
| `load_shedder.clear_failed_start`                 | admin                                                                     | target generator entities                                                                            |
| `load_shedder.set_monitor_only`                   | admin                                                                     | `config_entry_id`, `enabled`                                                                         |
| `load_shedder.release_all`                        | admin                                                                     | `config_entry_id`                                                                                    |
| `load_shedder.cancel_release`                     | admin                                                                     | `config_entry_id`                                                                                    |

Targets are the entities of a Load Shedder load (status sensor or override select) or generator (generator state sensor). Without a `duration`, `keep_on` uses the first override duration of the site and `keep_off` lasts until cleared (like the select). A caller who is not an administrator is refused a `duration` for `override` or `pause` that is longer than the longest configured override or pause duration; administrators and automations are not limited.
