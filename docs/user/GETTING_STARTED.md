# Getting Started with Load Shedder

Load Shedder decides which loads to switch off when power is short, and brings them back safely. This guide takes you from installation to your first live day.

## Prerequisites

- Home Assistant 2026.12.0 or newer
- Entities for the loads you want to manage (switches, climate, water heater and so on)
- Optional but recommended: a power or current sensor on each source that has a breaker limit, and a battery state-of-charge sensor if you have a battery
- An administrator account (all settings are admin only)

## Installation

### Via the Marketplace (recommended)

1. Go to **Settings** → **Marketplace**
2. Add `https://github.com/oraad/ha-load-shedder` as a custom repository, category "Integration". The Marketplace asks you to connect a GitHub account for repositories outside its catalog.
3. Open "Load Shedder" and click "Download"

A restart is not needed for the first installation; updates and removal ask for one.

### Manual installation

1. Download `load_shedder.zip` from the [latest release](https://github.com/oraad/ha-load-shedder/releases)
2. Unpack it into a new folder `custom_components/load_shedder/` in your Home Assistant configuration directory; its files are at the root of the archive
3. Restart Home Assistant

## Add the integration

1. **Settings** → **Devices & services** → **Add integration** → **Load Shedder**
2. Enter a site name, for example "Home".
3. Load Shedder lists the power sources it found and you tick the ones to create. It looks at your Energy dashboard (grid, battery, solar) and at your sensor names (a generator, for example, if a sensor is called "generator" or "genset"). Each line shows its sensors and their live readings. A sensor already taken by another proposal is left out, so a generator that shares its sensors with the grid is not proposed here; add it afterwards with **Add power source**. Sources that are not Home Assistant entities are skipped.

A new site starts in **watch-only (monitor-only) mode**. It decides and reports, but switches nothing.

## Build the plan

Use the buttons on the integration card. Every item is edited later with its pencil icon.

1. **Add power source.** Add what you have; all are optional. Pick **Grid**, **Generator**, **Battery** or **Solar**, then fill in one form:
   - The name (pre-filled) and the sensors. The list is pre-filled with suggestions from the Energy dashboard and from sensor names; remove or add sensors as needed. You do not say what each sensor is for: Load Shedder works it out from its type (power, current, voltage, on/off, status).
   - **Grid** or **generator**: optionally the breaker size in amps. Leave it empty for no cap (see [Configuration](CONFIGURATION.md#breaker-cap)).
   - **Generator**: "Can Load Shedder start it?". Leave it off if you start the generator by hand or it starts itself; then no control settings are needed at all. Turn it on to pick the start output.
   - **Battery**: a state-of-charge sensor or a voltage sensor, optionally power and capacity. **Solar**: one or more power sensors; they are added up.
   - A check screen lists each sensor with what it was taken as and its live reading. Tick **Reverse the power direction** (or **Reverse the battery power direction**) if a power sensor has the wrong sign.
   - Everything else (thresholds, maximum age, start and stop conditions) has a sensible default. To tune it, open the source's pencil icon → **Advanced** (or the other topics in the Edit menu).
2. **Shared input.** If the generator and the grid reach the house through the same inverter input, the form asks "Shares an inverter input with". It is answered for you when the sensors overlap with the other source. Load Shedder then sets up the input group itself; you do not need a separate **Add input group** (that stays for groups of three or more sources, which you add in one short form).
3. **Add priority tier.** One short form: a name, the level and the sources the tier may run on. Level 1 is shed first. Typical: 1 Comfort (water heater, pool pump), 2 Convenience, 3 Important. If a battery reports a percentage you can also pick a battery band **Preset**; that lets the tier run on the battery too. A permission entity, a solar-surplus gate and your own band numbers are under the tier's pencil icon → **Advanced**.
4. **Add load.** Two short forms, three when the shed action needs a value. First the entity, the tier and the order. Then, only if the entity can do more than turn off, what to do when shedding (a lower setting). Last the power sensor and the rated power; this form also lists the other entities of the same device that are restored with the load. Everything else has a default. Surge factor is 3 for climate and humidifier loads, 1 otherwise (set 3 yourself for a compressor behind a plain switch such as a fridge, 1 for heating elements); the minimum off time is 5 minutes for climate and water heaters. To change them, open the load's pencil icon.

   The pencil icon opens a menu of topics for tiers, loads and input groups. Nothing is stored until you choose **Save**; closing the dialog stores nothing.

Do not add critical loads (medical equipment, network gear, alarms). What is not added is never touched.

## First run: watch first

1. Leave **Monitor only** on. Open **Logbook** and look for Load Shedder entries. They read like "would shed: the supply limit was exceeded" and "would restore".
2. Open each load's **Status** sensor. Its `reason_text` attribute says in words why it is in its state (`reason` is the key).
3. Do this for **a few days** that include a grid outage or a heavy-use evening if possible. Check that:
   - the supply state matches reality (grid, generator, battery);
   - the loads it would shed are the ones you expect, in the right order;
   - nothing that must stay on appears;
   - no repair issue is open (Settings → Repairs).
4. Fix the plan: change tiers, rated power or caps.
5. When you trust it, go to the integration card → **Configure**, turn **Monitor only** off and submit. The site reloads and starts switching. You can also call `load_shedder.set_monitor_only` with `enabled: false` as admin.

## Everyday use for the household

Household members need no settings. Each load has:

- a **Status** sensor (on, shed, restoring, override, locked out), with the reason in words (attribute `reason_text`);
- an **Override** select to keep a load on or off for a while, when the admin allowed it.

The site has a **Pause** select to stop shedding for one or two hours. The guard, the battery floor, lockouts and generator safeties keep working while paused. The next section shows the easiest way to see and use all of this.

### The household card and page

Load Shedder brings two screens for the household. Both use only the controls above plus the generator buttons; they never show or change thresholds, caps or tiers.

- **The card.** In a dashboard, open the three dots → **Edit dashboard** → **Add card** and pick **Load Shedder household**. It shows the supply, each load with its status and override buttons, the pause control and the generators. See [Configuration](CONFIGURATION.md#household-card) for its options and [Examples](EXAMPLES.md) for YAML.
- **The page.** The sidebar has an entry **Load Shedder**, visible to every user, administrator or not. It shows the same status, the recent actions (what was shed or restored, and why) and the loads grouped by priority tier.

Good to know:

- **Turn on now** on a load that is shed asks for it to come back straight away, whatever its priority. It also works while shedding is paused. It is a request, not a switch: the row shows "Requested…" and says what it waits for, for example the minimum off time of the load or not enough room yet. The load comes back as soon as it is safe. If the supply is overloaded it can be switched off again. Setting the load back to **Automatic** cancels the request (so does an administrator's **Cancel release**). See [Restore, lockout and overrides](CONFIGURATION.md#restore-lockout-and-overrides).
- The generator **Start** and **Stop** buttons appear only for a generator whose **Household may start it** option is on (set by an administrator).
- Settings and administrator actions (such as `load_shedder.release_all` or `load_shedder.set_monitor_only`) stay administrator-only and are not on these screens. Administrators have a separate admin panel at `/load-shedder-admin`; the page shows an **Admin** link to administrators only. See the [README](../../README.md#admin-panel).
- After an update, a message "The integration was updated. Reload this page." can appear, with a **Reload** button. Your browser still holds the old screen; press the button (or reload the page or the app) to get the new one.
- The screens follow your Home Assistant language (English, Arabic with right-to-left layout, French), and the light or dark theme.

See [Examples](EXAMPLES.md) for a ready dashboard.

## Next steps

- [Configuration reference](CONFIGURATION.md)
- [Examples](EXAMPLES.md)
- Before removing the integration, call `load_shedder.release_all` (see the README).
