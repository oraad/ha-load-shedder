# Load Shedder

<!-- ha-marketplace:exclude-start -->

[![GitHub Release][releases-shield]][releases]
[![GitHub Activity][commits-shield]][commits]
[![License][license-shield]](LICENSE)

![Project Maintenance][maintenance-shield]
[![Checks][checks-shield]][checks]

<!-- ha-marketplace:exclude-end -->

<!-- ha-marketplace:exclude-start -->

**✨ Develop in the cloud:** Want to contribute or customize this integration? Open it directly in GitHub Codespaces - no local setup required!

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/oraad/ha-load-shedder?quickstart=1)

<!-- ha-marketplace:exclude-end -->

Load Shedder keeps a house on the power it has. It watches which source supplies the house (grid, generator, battery), switches off the least important loads in priority tiers when power is short or a breaker limit is near, and brings them back one at a time when there is room. It can also start and stop a generator, and it explains every decision in plain words.

> [!IMPORTANT]
> After setup Load Shedder is in **watch-only (monitor-only) mode**: it decides, reports and writes "would shed" entries to the logbook, but **switches nothing**. Watch it for a few days, then turn it off. See [Getting started](docs/user/GETTING_STARTED.md).

## ✨ Features

- **Sources are optional.** Use any mix of grid, generator, battery and solar. Give a source evidence (power flow, line voltage, status) and a breaker cap in A and/or W.
- **Priority tiers.** Tier 1 is shed first; higher tiers are kept longer. Battery bands, solar-surplus gates and permission entities (for example a utility outage schedule) decide when a tier may run.
- **Safe restores.** One load at a time, with admission control for start-up surges, minimum on and off times, a staggered gap and a lockout for loads that keep tripping the limit.
- **Generator control.** Start and stop conditions, quiet hours, warm-up, cool-down, minimum and maximum run, and alarms for a failed start, run or stop.
- **Household friendly.** Household members get a dashboard card and a sidebar page "Load Shedder" with the supply, a status per load, override and pause controls and generator buttons; the page also lists the recent actions. All settings stay in admin screens. See [Getting started](docs/user/GETTING_STARTED.md#the-household-card-and-page).
- **Admin panel.** Administrators get a page with the full picture: sources, headroom, tiers, a "Why now" list for every load, the action trace, maintenance buttons and a configuration export. See [Admin panel](#admin-panel).
- **Plain-language reasons**, a logbook entry per action, and a `load_shedder_action` event for your automations.
- **English, Arabic and French.**

**This integration sets up the following platforms.**

| Platform        | Description                                                                                                                       |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `sensor`        | Supply state, supply source, headroom, active cap, battery runtime, solar surplus, shed level, flow, generator state, load status |
| `binary_sensor` | Overload, and per source: available, connected, starting                                                                          |
| `select`        | Pause (site) and override (per load)                                                                                              |
| `button`        | Clear lockout and clear failed start (admin, disabled by default)                                                                 |

## 🚀 Quick start

<!-- ha-marketplace:exclude-start -->

### Install

Requires Home Assistant **2026.12.0** or newer.

1. **Marketplace (recommended).** Go to **Settings** → **Marketplace**, add `https://github.com/oraad/ha-load-shedder` as a custom repository with category **Integration**, open **Load Shedder** and select **Download**. [![Open your Home Assistant instance and open this repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=oraad&repository=ha-load-shedder&category=integration)
2. **Manual.** Download `load_shedder.zip` from the [latest release][releases], unpack it into `custom_components/load_shedder/` in your configuration directory (the files are at the root of the archive) and restart Home Assistant.

<!-- ha-marketplace:exclude-end -->

### Add the integration

[![Open your Home Assistant instance and start setting up a new integration.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=load_shedder)

Or go to **Settings** → **Devices & services** → **Add integration** → **Load Shedder**. Name your site (for example "Home"). Load Shedder then lists the sources it found, from your Energy dashboard and from sensor names (including a generator), and you tick the ones to create. Then add power sources, tiers and loads as described in [Configuration](#configuration).

## Supported devices

Load Shedder works with entities, not brands. It needs:

- **Loads**: any `switch`, `input_boolean`, `light`, `fan`, `climate`, `water_heater`, `humidifier`, `number`, `input_number`, `select` or `input_select` entity. A load can be turned off, or moved to a lower setting (HVAC mode, preset, temperature, water-heater operation mode or temperature, number value, select option).
- **Sensors (all optional)**: power (W, kW) or current (A, mA) on a source, a voltage sensor or a binary sensor that shows a line is live, a battery state of charge (%) or voltage (V), solar power, and a power or current sensor per load.
- **A generator start output (optional)**: a `switch`, `input_boolean`, `button`, `input_button` or `script`.

Sensors that report another unit are ignored and raise a repair issue.

## Prerequisites

- At least one **tier** and one **load** to manage something.
- For a breaker cap: a power or current sensor on that source. A sensor that updates every second or faster is strongly recommended (see [Breaker caps](#breaker-caps)).
- Admin rights to configure. Household members need none.

## Configuration

All settings are in admin screens: **Settings** → **Devices & services** → **Load Shedder**. Users who are not administrators cannot reach them.

- **Add power source / Add input group / Add priority tier / Add load** on the integration card (each is a sub-entry you can edit or delete later).
- **Configure** on the integration card for site settings.

Order: sources first, then tiers (a tier needs at least one source or battery), then loads (a load needs a tier). Full field reference: [docs/user/CONFIGURATION.md](docs/user/CONFIGURATION.md).

### Power sources

Kinds: **grid**, **generator**, **battery** (at most one per site) and **solar**.

- **Adding.** Pick the kind, then fill in one form: name, sensors (pre-filled from the Energy dashboard and from sensor names), and for grid and generator an optional breaker size in amps. A generator also asks "Can Load Shedder start it?"; leave it off for a generator you start by hand and no control settings appear. A check screen shows what each sensor was taken as and lets you reverse a power sensor's direction.
- **Editing.** The pencil icon opens a menu: name and sensors, shared input, breaker limit, generator control, **Advanced** (thresholds, maximum ages, state maps, voltage and power factor). Nothing is saved until **Save**.
- **Evidence kinds** (grid and generator; use at least one): _power flow_ (sensor above a threshold; default 50 W or 0.2 A), _line voltage or presence_ (voltage sensor with a threshold, or a binary sensor), _status_ (an entity mapped to connected, running, starting or off). A _hint_ is a weaker clue that never raises a limit by itself; its state map is informational. A status map counts as evidence.
- **Separate or shared input.** If each source has its own port or meter, it is judged by its own evidence. If two or more sources sit behind one input (for example grid and generator behind one transfer switch), say so in the add form ("Shares an inverter input with", pre-answered when the sensors overlap) and the **input group** is created for you; the standalone **Add input group** stays for edits and larger groups. Choose manual or automatic transfer switch (ATS, with a preferred source), an "input present" sensor and an optional switch-position sensor. When the evidence cannot tell which source is connected, the supply is **ambiguous**: the tightest cap applies and nothing is restored.

### Breaker caps

<a id="breaker-caps"></a>

- Set a cap in **amps, watts or both**; each is checked on its own. Load Shedder keeps the load under the **target** (default 90 %) of the limit.
- **Profile.** **Strict** (default) sheds as soon as a fresh or estimated reading exceeds the target. Choose it unless you know your breaker: old breakers drift, hot enclosures derate them, and electronic limiters cut exactly at the rating. **Tolerant** allows an overload you enter (percent over and seconds) and is only for a standard breaker with a known curve.
- **Voltage.** Prefer a current sensor (amps are measured, never estimated), then a live voltage sensor, then the nominal voltage (default by country: 230 V, Lebanon 220 V, US/Canada/Mexico 120 V, Japan 100 V, Taiwan 110 V). Conversions are conservative: amps from watts use the lowest plausible voltage (default 85 % of nominal) and a power factor of 0.85; watts from amps use the nominal or live voltage and a power factor of 1.
- **Use a fast meter on a capped source.** The setup warns when the flow sensor updates slower than 5 s. A software limit cannot beat a magnetic trip; a meter that updates about every second (for example a Shelly Pro EM) narrows the gap. Admission control and the target margin do the rest.
- **Inverter-enforced caps.** If the inverter already holds the source at its limit (for example peak shaving or an input-current limit) tick "Inverter enforces the limit" and optionally pick the entity that holds the limit. The guard then protects the battery and the loads wired before the inverter, not the breaker.

### Tiers and loads

- A **tier** is added in one short form: a name, a level (1 is shed first, each level used once) and the sources it may run on. A battery band preset (25/40, 35/50, 45/60 %) is offered when a battery reports a percentage, and picking one lets the tier run on the battery. Under Edit → Advanced: own band numbers (shed below, restore above), an optional permission entity (a `binary_sensor`, `input_boolean` or `schedule`, for example a utility outage schedule), an optional minimum solar surplus, and what to do when readings go stale (hold or shed).
- A **load** is added in two short forms (three when the shed action needs a value): target entity, tier and order; the shed action; a power sensor and the rated power. The last form names the other entities of the device that are restored with the load. Under Edit: a current sensor, the surge factor (3 for a compressor, 1 for a heating element), minimum on and off times (climate and water heater default to 5 min off), related entities and "Allow manual override", which lets people keep it on or off.
- An **input group** is added in one short form (name, sources, input sensor). Edit has one page per topic: sources, input sensor, mode, switch position.
- Every Edit menu stores nothing until you choose **Save**; saving without a change keeps the item as it was.
- One entity belongs to one load only.

### Site options (Configure)

Monitor only, safety margin (watts kept free below a limit), nominal voltage, battery floor (default 20 %), notify targets, the choices offered for overrides and pauses, and the house load source (measured, derived from the supply, or the sum of loads). A timings section holds the restore gap (30 s), settle time (5 s), slow-sensor warning (5 s) and notification rate limit (1 per type per hour).

### Generator control

Optional per generator (needs a start output):

- **Output**: _hold_ keeps a switch on while running; _pulse_ presses it once.
- **Start** when any enabled condition holds: battery below a level, house load above a value, or a permission entity (`binary_sensor`, `input_boolean` or `switch`) is on.
- **Stop** when battery is above a level, house load is below a value, or a source you choose becomes available (for example the grid).
- **Quiet hours**: stricter start thresholds (battery below, load above) between two local times; they work across midnight.
- **Timings**: warm-up 60 s, minimum run 30 min, maximum run (off by default), cool-down 180 s, rest, failed start after 90 s, failed stop after 5 min.
- **Household may start it** (off by default): lets non-admin users ask for a start or stop through the same safeties.
- **Failures** (failed start, run or stop) raise a notification and a repair issue and block automatic starts until cleared.

## Supported functionality

Entities belong to the site device, to one device per grid or generator source, and to one device per load. Statuses are readable by everyone; configuration is not an entity.

### Site

- **Supply source** (sensor, text): the supplying source in words (its name, or Battery, Off, Unknown, Ambiguous; for an ambiguous supply the candidate names joined with " / "). **Use this one on dashboards.**
- **Supply** (sensor, enum): the supplying source's type (`grid`, `generator`), or `battery`, `off`, `undetermined`, `ambiguous`; attributes `source` (name of the supplying grid or generator, so two generators can be told apart), `source_id`, `evidence`, `candidates`, `source_names` (id to name). Use it in automations.
- **Headroom power**, **Headroom current**, **Active cap** (only when a cap exists)
- **Battery runtime** (only when a battery is set up), **Solar surplus** (only with solar), **Shed level**
- **Overload** (binary sensor, problem)
- **Pause** (select: Automatic, Pause for 1 hour, Pause for 2 hours; the choices follow your pause durations). The guard, battery floor, lockouts and generator safeties keep running while paused.

### Sources

- **Available**, **Connected**, **Starting** (starting only for generators)
- **Flow** (when a flow sensor is set)
- **Generator state** (idle, start requested, starting, running, cooling down, failed; attribute `alarm`) when a start output is set
- **Clear failed start** (button, admin, disabled by default)

### Loads

- **Status** (on, shed, restoring, override, locked out, unmanaged, undetermined) with the attributes `reason` (a key), `reason_text` (the reason in plain words), `reason_params`, `eta` (expected at), `override_until`, `turn_on_requested` (a "Turn on now" request waits to restore the shed load) and `tier`
- **Override** (select: Automatic, Keep on for 1 hour, Keep on for 2 hours, Keep off) when overrides are allowed for the load
- **Clear lockout** (button, admin, disabled by default)

### Actions

| Action                                                                                                  | Who                         | What it does                                                                                             |
| ------------------------------------------------------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------- |
| `load_shedder.override` (`mode`, `duration` or `until_supply_changes`)                                  | anyone, on load entities    | Keep a load on or off for a while. Refused when locked out, not allowed, or the battery is at its floor. |
| `load_shedder.clear_override`                                                                           | anyone                      | Back to automatic.                                                                                       |
| `load_shedder.pause` (`config_entry_id`, `duration`) / `resume`                                         | anyone                      | Stop or resume shedding. Pause is refused at the battery floor.                                          |
| `load_shedder.generator_start` / `generator_stop`                                                       | admin; household if allowed | Ask a generator to start or stop through its safeties. Automations are allowed.                          |
| `load_shedder.clear_lockout`, `clear_failed_start`, `set_monitor_only`, `release_all`, `cancel_release` | admin only                  | Maintenance. `release_all` restores every shed load one by one through the normal restore path.          |

### Events, logbook and notifications

- Every action fires `load_shedder_action` (data: `kind`, `entry_id`, `name`, `load_id`/`source_id`, `tier_id`, `reason`, `reason_params`, `monitor_only`) and appears in the logbook, as "would shed" while watch-only.
- Notifications go to the notify targets you choose (lockout, overload shed, failed generator, unknown supply, refused override, another automation fighting Load Shedder, grid lost or back, generator started or stopped), rate limited per type and per load, source or site (two generators failing are both reported) with a "resolved" follow-up. "Generator started" is sent when the generator connects, not when the command goes out. Watch-only mode sends no notifications.
- Repair issues: removed source in use, missing tier or entity, unusable unit, input group conflict, lockout, generator failures, another automation fighting Load Shedder, house load without a value.

## How decisions are made

1. Which source supplies the house? Unknown or ambiguous supply never raises a limit and never restores a load.
2. A tier is allowed when the supply is in its allowed sources, its battery band permits, its permission entity is on and its surplus gate passes. If a tier is shed, every lower tier is shed too.
3. The guard sheds as many loads as the estimate needs when flow passes the target, lowest tier first, and waits for a fresh reading to verify. Overrides do not protect a load from the guard.
4. **Admission**: a load comes back only when headroom covers its rated power times its surge factor.
5. **Restores** are strictly ordered: highest tier first, one at a time, after the minimum off time, with a gap of at least 30 s (and twice the source sensor's update interval). A big load waiting for headroom holds smaller ones behind it.
6. **Lockout**: three guard sheds within 30 minutes of a restore lock the load out until the supply changes or an admin clears it.
7. **Battery floor**: while the battery supplies the house and its charge is below the floor, every tier is shed, and overrides and pauses end.
8. State is saved: after a restart nothing is restored en masse.

## Admin panel

The admin panel is a page for administrators. It has no sidebar entry. Open it with the **Admin** link on the household page (shown to administrators only) or go to `/load-shedder-admin`. Add `?config_entry=<entry_id>` to pick a site; without it the first site by name opens and a picker lets you switch. Other users get no access.

- **Overview.** Supply state with its evidence and candidates, each source (available, connected, starting), flow, headroom in W and A (which limit binds and the active limit), the measured update interval, the battery, generator states, the tiers in level order and every load with its status, reason and ETA. A status line shows overload, shed level, pause and a release in force. Open **Why now** on a load to see the checks behind its state (supply, tier, guard, restore, lockout, override, release, monitor only). Each check says ok, blocks or info.
- **Trace.** The action log of the engine: sheds, restores and generator starts and stops. It keeps the last 500 entries, also across restarts (saved at most once a minute). Filter by load or source and by outcome (applied, would, refused, failed). Bookkeeping entries are hidden until you show them. Diagnostics still carry the last 50 decisions.
- **Maintenance.** **Monitor only** on or off, **Release all** and **Cancel release** (shown while a Release all is in force), each with a confirmation. **Clear lockout** and **Clear failed start** sit on the affected rows. They use the same admin actions as before, so the logbook entries are the same. A household "Turn on now" request does not count as a release in force.
- **Export.** Downloads `load-shedder-<site>-<date>.json` with the whole site configuration as stored, including item ids. Import comes in a later release.
- **Settings.** Edit the site options, the tiers (add, remove, reorder with the arrows or by dragging) and the loads on one page. Every change is checked as you type, and one **Save** applies all of them together; **Discard** drops them. Sources and input groups are edited here too: add a source from suggested sensors, check the roles Load Shedder worked out, share an inverter input, and remove a source with a prompt about where it is used. See [Settings tab](docs/user/CONFIGURATION.md#settings-tab-sources-and-input-groups). The integration's **Configure** cog still opens the old form until the full editors arrive in a later release.

## Examples

See [docs/user/EXAMPLES.md](docs/user/EXAMPLES.md): a household dashboard with standard cards and an automation on the `load_shedder_action` event.

## Data updates

Load Shedder is calculated locally from entity states (`iot_class: calculated`). It re-evaluates about a second after any input changes, plus a 10-second timer tick. It does no polling of devices and calls no cloud service. The first 60 seconds after start-up are a grace period without writes.

## Known limitations

- The household card and the sidebar page exist, but they show and control only what a household needs. The [admin panel](#admin-panel) shows and maintains the running site, and its Settings tab edits site options, tiers, loads, sources and input groups. Standard tile and entities cards still work (see [Examples](docs/user/EXAMPLES.md)).
- Per-phase budgets are not supported: each source has one total budget.
- Utility outage schedules are supported through a tier's permission entity (a schedule or sensor exposed as an entity); there is no built-in schedule.
- Hint state maps are informational; they never raise a limit (status maps count as evidence).
- Restores are strictly ordered: a big load waiting for headroom holds smaller ones behind it.
- Only English, Arabic and French.
- Software cannot beat a magnetic breaker trip. Use a fast meter, the target margin, admission control or an inverter-enforced cap.

## Troubleshooting

<details>
<summary><strong>Nothing is switched</strong></summary>

Watch-only mode is on by default. Turn off **Monitor only** under **Configure** (or call `load_shedder.set_monitor_only` as admin). The site reloads to apply it.

</details>

<details>
<summary><strong>Supply is "undetermined" or "ambiguous"</strong></summary>

Check the source's evidence sensors and their maximum age (default 120 s). For sources behind one input, add an input group, and a position sensor if you have one. Open the supply sensor and read its `evidence` attribute. Loads stay as they are while the supply is unclear.

</details>

<details>
<summary><strong>A load is "locked out"</strong></summary>

It was shed three times soon after restoring. Fix the cause (limit too low, load too big), then press **Clear lockout** (enable the button first) or call `load_shedder.clear_lockout` as admin.

</details>

<details>
<summary><strong>A load is "unmanaged"</strong></summary>

Its target entity is missing. Bring it back or edit the load. The other loads keep running.

</details>

<details>
<summary><strong>"An evidence entity is missing"</strong></summary>

A source reads an entity that does not exist (status, flow, generator starting signal, input present or position). That reading counts as unknown, so Load Shedder never assumes the source is connected. Bring the entity back or edit the source.

</details>

<details>
<summary><strong>Another automation fights Load Shedder</strong></summary>

Something turns a shed load back on. Find and change that automation, or set a longer override.

</details>

<details>
<summary><strong>Generator failed</strong></summary>

Check the generator, then clear the repair issue, press **Clear failed start**, or call `load_shedder.clear_failed_start`.

</details>

<details>
<summary><strong>Debug logging and diagnostics</strong></summary>

```yaml
logger:
  default: info
  logs:
    custom_components.load_shedder: debug
```

Download diagnostics from the integration card (3 dots menu). It holds the redacted configuration, inputs, evidence, supply state, snapshots and recent decisions.

</details>

## Removing the integration

Load Shedder leaves loads as they are when you disable or remove it. So **before you remove it**, call `load_shedder.release_all` as admin (Developer tools → Actions). It restores every shed load, one at a time, through the normal restore path. Wait until no load status shows `shed` or `restoring`, then remove the integration.

If you disable or remove it with loads still shed, a notification lists each of them and its previous state, and you switch them back yourself.

Then go to **Settings** → **Devices & services** → **Load Shedder** → 3 dots menu → **Delete**. Remove the repository in the Marketplace if you no longer want it.

<!-- ha-marketplace:exclude-start -->

## 🤝 Contributing

Contributions are welcome! Please open an issue or pull request if you have suggestions or improvements.

You have three options to set up a development environment — expand below for full details.

<details>
<summary><strong>Development Setup</strong></summary>

Options 1 and 2 provide the same fully-configured dev container with Home Assistant, Python 3.14, Node.js LTS, and all necessary tools; they differ only in where it runs. Option 3 sets up the checkout without a container.

### Option 1: GitHub Codespaces (Recommended) ☁️

Develop directly in your browser without installing anything locally!

1. Click the green **"Code"** button in this repository
2. Switch to the **"Codespaces"** tab
3. Click **"Create codespace on main"**
4. **Wait for setup** (2-3 minutes first time) — everything installs automatically
5. **Create a branch** before you change anything, because the codespace starts on `main`: `git switch -c fix/short-description`

> [!TIP]
> Codespaces gives you **60 hours/month free** for personal accounts. When you start Home Assistant (`script/develop`), port 8123 forwards automatically.

### Option 2: Local Development with VS Code 💻

#### Local development requirements

You'll need these installed locally:

- **A Docker-compatible container engine** — see options by platform:

  | Option                                                                                                                   | 🍎 macOS | 🐧 Linux | 🪟 Windows | Notes                                                                                                                                                                                                                                     |
  | ------------------------------------------------------------------------------------------------------------------------ | :------: | :------: | :--------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | [Docker Desktop](https://www.docker.com/products/docker-desktop/)                                                        |    ✅    |    ✅    |     ✅     | **Easiest starting point for all platforms.** GUI-based, well-documented, one installer. Uses WSL2 as default backend on Windows (Hyper-V also available). Installation requires admin rights; daily use does not. Free for personal use. |
  | [OrbStack](https://orbstack.dev/) ⭐                                                                                     |    ✅    |    —     |     —      | **Recommended for macOS** once Docker Desktop feels slow. Starts in ~2s, much lighter on RAM/CPU, full Docker API compatibility. Free for personal use.                                                                                   |
  | [Docker CE](https://docs.docker.com/engine/install/) (native) ⭐                                                         |    —     |    ✅    |     —      | **Recommended for Linux.** Install directly via your package manager — no VM, no GUI, no overhead. Free.                                                                                                                                  |
  | [WSL2](https://learn.microsoft.com/windows/wsl/install) + [Docker CE](https://docs.docker.com/engine/install/ubuntu/) ⭐ |    —     |    —     |     ✅     | **Recommended for Windows** once you're comfortable with WSL2. Docker runs natively inside WSL2 — no GUI overhead. Requires one-time WSL2 setup. Free.                                                                                    |
  | [Rancher Desktop](https://rancherdesktop.io/)                                                                            |    ✅    |    ✅    |     ✅     | Open source by SUSE. GUI-based, uses WSL2 on Windows. Good alternative to Docker Desktop. Free.                                                                                                                                           |
  | [Colima](https://github.com/abiosoft/colima)                                                                             |    ✅    |    ✅    |     —      | CLI-only, very lightweight. Good for terminal-focused workflows. Free.                                                                                                                                                                    |

- **VS Code** with the [Dev Containers extension](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-containers)
- **Git** — macOS and Linux usually have it already; see below if not, or to get a newer version:
  - **🍎 macOS:** The system Git (`xcode-select --install`) works fine. Recommended: `brew install git` ([Homebrew](https://brew.sh/)) for a current version.
  - **🐧 Linux:** Usually pre-installed. If not: `sudo apt install git` (or your distro's equivalent).
  - **🪟 Windows + WSL2 ⭐:** Install Git _inside WSL2_ with `sudo apt install git`. Git on Windows itself is not needed — VS Code clones and operates entirely within WSL2.
  - **🪟 Windows + Docker Desktop:** Install via `winget install Git.Git` or download [Git for Windows](https://git-scm.com/download/win).
- **Hardware** — the devcontainer runs a full Home Assistant instance including Python tooling:

  |          | Minimum    | Recommended                           |
  | -------- | ---------- | ------------------------------------- |
  | **RAM**  | 8 GB       | 16 GB or more                         |
  | **CPU**  | 4 cores    | 8 cores or more                       |
  | **Disk** | 10 GB free | 20 GB free (SSD strongly recommended) |

> [!TIP]
> **Not sure which Docker option to pick?** Start with [Docker Desktop](https://www.docker.com/products/docker-desktop/) — it works on all platforms, has a GUI, and needs no extra setup. The ⭐ options are faster alternatives once you're comfortable. macOS and Linux offer the best devcontainer experience — containers run with no extra VM layer and file I/O is fast. Windows works well too; this integration uses named container volumes (files live inside WSL2, not on the Windows drive) to keep performance acceptable.

> [!NOTE]
> **New to Dev Containers?** See the [VS Code Dev Containers documentation](https://code.visualstudio.com/docs/devcontainers/containers#_system-requirements) for system requirements and how to install the extension. **Once the extension is installed, you're done** — this repository already ships a complete devcontainer configuration. You don't need to follow the rest of the VS Code guide; the setup steps below are all that's needed.

#### Setup Steps

1. **Clone in a Dev Container:**

   **🍎 macOS / 🐧 Linux:** Clone the repository and open the folder in VS Code → click **"Reopen in Container"** when prompted (or `F1` → **"Dev Containers: Reopen in Container"**).

   **🪟 Windows:** In VS Code, press `F1` → **"Dev Containers: Clone Repository in Named Container Volume..."** and enter the repository URL. This keeps files inside WSL2 for best I/O performance.

2. Wait for the container to build (2-3 minutes first time)

3. **Create a branch** for your change: `git switch -c fix/short-description`

4. **Start developing**:

   ```bash
   script/develop  # Home Assistant runs at http://localhost:8123
   ```

### Option 3: Without a Dev Container 🧑‍💻

Claude Code, Codex, OpenCode or GitHub Copilot can work on the repository directly — on your machine or in their
cloud environments. When a session starts, the agent's hook prepares the checkout: in a Claude Code cloud session it
installs everything by itself, and Codex cloud picks up the install command from `AGENTS.md`. Nothing has to be
configured in the cloud environment.

On your own machine, the scripts need bash 4.4 or newer (on macOS: `brew install bash`). Install
[mise](https://mise.jdx.dev/getting-started.html), which provides [uv](https://docs.astral.sh/uv/) and the other tools in
their pinned versions; without mise you have to install them yourself, and the setup stops when uv is missing. Then run:

```bash
script/setup/bootstrap  # Python, the tools from mise.toml, Home Assistant and the test dependencies
script/develop          # Home Assistant runs at http://localhost:8123
```

</details>
<!-- ha-marketplace:exclude-end -->

---

## 🤖 AI-Assisted Development

> [!NOTE]
> **Transparency Notice:** This integration was developed with assistance from AI coding agents (GitHub Copilot,
> Claude, and others). AI assistance by itself neither guarantees nor rules out software quality. To make an informed
> installation decision, review the project's stated maturity, known limitations, automated test coverage, real-device
> testing, and the extent of human review. The maintainer should replace the fields below with accurate project-specific
> details rather than implying checks that were not performed. See the blueprint's [`AI_POLICY.md`](AI_POLICY.md) for
> guidance.
>
> - **AI assistance:** limited / substantial / predominant
> - **Human review:** complete / partial / spot-checked / not performed
> - **Automated tests:** [describe or state "not performed"]
> - **Real-device or service testing:** [describe or state "not performed"]
> - **Work behind it:** [devices or accounts tested, how long it has been maintained, or state "not stated"]
> - **Maturity and known limitations:** [describe]
>
> If you encounter unexpected behavior, please [open an issue](../../issues) on GitHub.
>
> _This section can be removed or modified if AI assistance was not used in your integration's development._

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

[checks]: https://github.com/oraad/ha-load-shedder/actions/workflows/lint.yml
[checks-shield]: https://img.shields.io/github/actions/workflow/status/oraad/ha-load-shedder/lint.yml?branch=main&label=checks&style=for-the-badge
[commits-shield]: https://img.shields.io/github/commit-activity/y/oraad/ha-load-shedder.svg?style=for-the-badge
[commits]: https://github.com/oraad/ha-load-shedder/commits/main
[license-shield]: https://img.shields.io/github/license/oraad/ha-load-shedder.svg?style=for-the-badge
[maintenance-shield]: https://img.shields.io/badge/maintainer-%40oraad-blue.svg?style=for-the-badge
[releases-shield]: https://img.shields.io/github/release/oraad/ha-load-shedder.svg?style=for-the-badge
[releases]: https://github.com/oraad/ha-load-shedder/releases
