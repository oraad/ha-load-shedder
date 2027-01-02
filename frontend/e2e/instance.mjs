// Scratch Home Assistant for the smoke script: config, seeded config entry, process, users and tokens.
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, symlinkSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const REPO = resolve(HERE, "../..");
export const HASS = process.env.HASS ?? "/root/ha-workspace/upstream/core/.venv/bin/hass";
export const PORT = 8133;
export const BASE = `http://127.0.0.1:${PORT}`;
export const CLIENT_ID = `${BASE}/`;
export const ENTRY_ID = "01SMOKELOADSHEDDER";

const CONFIG = `
homeassistant:
  name: Smoke
  country: LB
  language: en
  time_zone: Asia/Beirut
  unit_system: metric
  latitude: 33.9
  longitude: 35.5
frontend:
http:
  server_port: ${PORT}
  server_host: 127.0.0.1
websocket_api:
api:
onboarding:
logger:
  default: warning
  logs:
    custom_components.load_shedder: debug
input_boolean:
  grid_on: { name: Grid on, initial: true }
  gen_running: { name: Generator running, initial: false }
  gen_out: { name: Generator output, initial: false }
  heater: { name: Water heater, initial: true }
  ac: { name: Air conditioner, initial: true }
  pump: { name: Garden pump, initial: true }
  gen2_run: { name: Generator 2 running, initial: false }
  inverter_live: { name: Inverter input live, initial: true }
  gen2_out: { name: Generator 2 output, initial: false }
template:
  - binary_sensor:
      - name: Generator 2 state
        state: "{{ is_state('input_boolean.gen2_run', 'on') }}"
      - name: Inverter input present
        state: "{{ is_state('input_boolean.inverter_live', 'on') }}"
  - sensor:
      - name: Battery state of charge
        unit_of_measurement: "%"
        device_class: battery
        state: "78"
      - name: Battery power
        unit_of_measurement: W
        device_class: power
        state: "1400"
      - name: Inverter rated power
        unit_of_measurement: W
        device_class: power
        state: "12000"
input_number:
  grid_w: { name: Grid power, min: 0, max: 10000, initial: 200, step: 1, unit_of_measurement: W }
`;

const sub = (type, id, data) => ({
  data,
  subentry_id: id,
  subentry_type: type,
  title: data.name ?? id,
  unique_id: null,
});

function entryStorage() {
  const now = new Date().toISOString();
  const load = (id, name, tier, order) =>
    sub("load", id, {
      name,
      entity_id: `input_boolean.${id}`,
      tier_id: tier,
      order,
      action: { kind: "turn_off" },
      power_entity: null,
      current_entity: null,
      rated_w: 800,
      surge_factor: 1,
      min_on_s: 0,
      min_off_s: 0,
      override_allowed: true,
    });
  const subentries = [
    sub("source", "grid", {
      kind: "grid",
      name: "Grid",
      evidence: [{ entity_id: "input_boolean.grid_on", role: "status", state_map: { on: "connected", off: "off" } }],
      flow: { entity_id: "input_number.grid_w", role: "flow", threshold: 50, max_age_s: 86400 },
      cap: { max_power_w: 1000, max_current_a: null },
    }),
    sub("source", "gen", {
      kind: "generator",
      name: "Generator",
      evidence: [{ entity_id: "input_boolean.gen_running", role: "status", state_map: { on: "running", off: "off" } }],
      generator: { starting: null, output_entity: "input_boolean.gen_out", min_run_s: 0, cooldown_s: 0 },
    }),
    sub("tier", "t_low", { name: "Essentials", level: 1, allowed_sources: ["grid", "gen"] }),
    sub("tier", "t_mid", { name: "Comfort", level: 2, allowed_sources: ["grid", "gen"] }),
    sub("tier", "t_high", { name: "Luxury", level: 3, allowed_sources: ["grid"] }),
    load("heater", "Water heater", "t_high", 1),
    load("ac", "Air conditioner", "t_mid", 1),
    load("pump", "Garden pump", "t_low", 1),
  ];
  return {
    version: 1,
    minor_version: 5,
    key: "core.config_entries",
    data: {
      entries: [
        {
          created_at: now,
          data: { name: "Home" },
          disabled_by: null,
          discovery_keys: {},
          domain: "load_shedder",
          entry_id: ENTRY_ID,
          minor_version: 1,
          modified_at: now,
          options: { monitor_only: false, nominal_v: 220 },
          pref_disable_new_entities: false,
          pref_disable_polling: false,
          source: "user",
          subentries,
          title: "Home",
          unique_id: null,
          version: 1,
        },
      ],
    },
  };
}

export function prepare(dir) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, ".storage"), { recursive: true });
  mkdirSync(join(dir, "custom_components"), { recursive: true });
  symlinkSync(join(REPO, "custom_components/load_shedder"), join(dir, "custom_components/load_shedder"));
  writeFileSync(join(dir, "configuration.yaml"), CONFIG);
  writeFileSync(join(dir, ".storage/core.config_entries"), JSON.stringify(entryStorage()));
}

export function start(dir) {
  const proc = spawn(HASS, ["-c", dir], { stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  proc.stdout.on("data", (d) => (log += d));
  proc.stderr.on("data", (d) => (log += d));
  return { proc, log: () => log };
}

export async function waitUp(timeoutMs = 240000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      const r = await fetch(`${BASE}/api/onboarding`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("Home Assistant did not start");
}

async function exchange(code) {
  const r = await fetch(`${BASE}/auth/token`, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: CLIENT_ID }),
  });
  if (!r.ok) throw new Error(`token ${r.status} ${await r.text()}`);
  return r.json();
}

const post = (path, token, body) =>
  fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });

/** Onboard the owner (admin) and return its token response. */
export async function onboardOwner() {
  const r = await fetch(`${BASE}/api/onboarding/users`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_id: CLIENT_ID,
      name: "Owner",
      username: "owner",
      password: "owner-pass-1",
      language: "en",
    }),
  });
  if (!r.ok) throw new Error(`onboarding ${r.status} ${await r.text()}`);
  const tokens = await exchange((await r.json()).auth_code);
  const t = tokens.access_token;
  await post("/api/onboarding/core_config", t, {});
  await post("/api/onboarding/analytics", t, {});
  await post("/api/onboarding/integration", t, { client_id: CLIENT_ID, redirect_uri: CLIENT_ID });
  return tokens;
}

/** Log a username/password in through the login flow and return its token response. */
export async function login(username, password) {
  const flow = await (
    await fetch(`${BASE}/auth/login_flow`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ client_id: CLIENT_ID, handler: ["homeassistant", null], redirect_uri: CLIENT_ID }),
    })
  ).json();
  const done = await (
    await fetch(`${BASE}/auth/login_flow/${flow.flow_id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ client_id: CLIENT_ID, username, password }),
    })
  ).json();
  if (done.type !== "create_entry") throw new Error(`login failed: ${JSON.stringify(done)}`);
  return exchange(done.result);
}

/** A tiny websocket client; resolves each command with its result or rejects with the error object. */
export async function connect(token) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/api/websocket`);
  const pending = new Map();
  let id = 0;
  await new Promise((resolveOpen, reject) => {
    ws.onerror = () => reject(new Error("websocket error"));
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === "auth_required") ws.send(JSON.stringify({ type: "auth", access_token: token }));
      else if (msg.type === "auth_ok") resolveOpen();
      else if (msg.type === "auth_invalid") reject(new Error("auth_invalid"));
      else if (msg.id && pending.has(msg.id)) {
        const { resolve: ok, reject: bad } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.type === "result" && msg.success) ok(msg.result);
        else bad(Object.assign(new Error(msg.error?.message ?? "failed"), { error: msg.error }));
      }
    };
  });
  return {
    call: (payload) =>
      new Promise((ok, bad) => {
        const n = ++id;
        pending.set(n, { resolve: ok, reject: bad });
        ws.send(JSON.stringify({ id: n, ...payload }));
      }),
    close: () => ws.close(),
  };
}

export const states = async (token) =>
  (await fetch(`${BASE}/api/states`, { headers: { authorization: `Bearer ${token}` } })).json();

export const setState = (token, domain, service, data) => post(`/api/services/${domain}/${service}`, token, data);

export const exists = existsSync;
