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
3. If your Energy dashboard describes a grid, battery or solar source, choose which ones to import. One source is created per kind. Sources that are not Home Assistant entities are skipped.

A new site starts in **watch-only (monitor-only) mode**. It decides and reports, but switches nothing.

## Build the plan

Use the buttons on the integration card. Every item is edited later with its pencil icon.

1. **Add power source.** Add what you have; all are optional.
   - **Grid** or **generator**: choose how to tell the source works (power flow, line voltage or presence, status). You see live readings on the next step; check the sign and units. Then set an optional breaker cap (see [Configuration](CONFIGURATION.md#breaker-cap)).
   - **Battery**: a state-of-charge sensor or a voltage sensor, optionally power and capacity.
   - **Solar**: one or more power sensors; they are added up.
2. **Add input group** (only if two sources share one physical input, for example grid and generator behind one transfer switch).
3. **Add priority tier.** Level 1 is shed first. Typical: 1 Comfort (water heater, pool pump), 2 Convenience, 3 Important. Choose which sources each tier may run on, and optionally a battery band, a permission entity or a solar-surplus gate.
4. **Add load.** Choose the entity, the tier, and what to do when shedding (turn off, or a lower setting). Add the rated power (or a power sensor), the surge factor (3 is the default for climate and humidifier loads, 1 otherwise; set 3 yourself for a compressor behind a plain switch such as a fridge, 1 for heating elements) and the minimum off time.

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
