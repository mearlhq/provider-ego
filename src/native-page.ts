import * as runtime from '@mearl/native-host/page-runtime';
import type { CdpTransport, PageRuntime } from '@mearl/native-host/page-runtime';
import type { ProviderAction } from '@mearl/provider';

const { CDP_PAGE_CAPTURE_ACTIONS, createPageRuntime } = runtime;
export const runtimeActions: readonly ProviderAction[] = Reflect.get(runtime, 'CDP_PAGE_RUNTIME_ACTIONS') ?? CDP_PAGE_CAPTURE_ACTIONS;

const ego = (globalThis as any).ego;
const hosts = new Map<string, { host: Promise<PageRuntime>; targetId: string }>();
const transports = new Map<number, CdpTransport>();
let nextId = 1_000_000_000;
const pending = new Map<number, { id: number; receive(message: string): void }>();
const channels = new Set<(message: string) => void>();
let installed = false;
let probing = false;
let monitor: ReturnType<typeof setInterval> | undefined;
const activeHosts = new Set<string>();
function hostActivity(key: string, active: boolean) {
  if (active) activeHosts.add(key); else activeHosts.delete(key);
  if (!activeHosts.size) { clearInterval(monitor); monitor = undefined; }
  else if (!monitor) { monitor = setInterval(probeControl, 250); monitor.unref(); }
}
async function probeControl() {
  if (probing || !activeHosts.size) return;
  probing = true;
  try {
    for (const id of new Set([...activeHosts].map(key => Number(key.split(':')[0])))) {
      await assertEgoControl(id).catch(() => {});
    }
  } finally { probing = false; }
}

function installMux() {
  if (installed) return;
  installed = true;
  let originalMessage = ego.onCDPMessage;
  let originalError = ego.onSendCDPMessageError;
  const receive = (raw: string) => {
    const message = JSON.parse(raw);
    if (typeof message.id === 'number' && pending.has(message.id)) {
      const route = pending.get(message.id)!; pending.delete(message.id);
      route.receive(JSON.stringify({ ...message, id: route.id })); return;
    }
    if (!message.id) for (const receive of channels) receive(raw);
    originalMessage?.(raw);
  };
  // Ego's send-error callback has no request ID. Reject all pending native work;
  // attributing it to one command would risk continuing after a lost task lease.
  const failed = (message: string, code?: string) => {
    for (const route of pending.values()) route.receive(JSON.stringify({ id: route.id, error: { message: `${code ?? 'EGO_CDP_ERROR'}: ${message}` } }));
    pending.clear();
    for (const entry of hosts.values()) void entry.host.then(host => host.suspend()).catch(() => {});
    originalError?.(message, code);
  };
  const send = ego.sendCDPMessage.bind(ego);
  // Ego SDK refreshes its callbacks before every send. Reattach the multiplexer
  // at the native send boundary and preserve the SDK's newest callbacks.
  ego.sendCDPMessage = (message: string) => {
    if (ego.onCDPMessage !== receive) originalMessage = ego.onCDPMessage;
    if (ego.onSendCDPMessageError !== failed) originalError = ego.onSendCDPMessageError;
    ego.onCDPMessage = receive;
    ego.onSendCDPMessageError = failed;
    return send(message);
  };
}

export async function assertEgoControl(spaceId: number) {
  try {
    ego.useTaskSpace(spaceId);
    const result = await ego.listTabs();
    if (result?.error) throw new Error(`${result.error_code}: ${result.error}`);
  } catch (error) {
    suspendNativePages(spaceId);
    throw error;
  }
}

export function suspendNativePages(spaceId: number) {
  for (const [key, entry] of hosts) {
    if (key.startsWith(`${spaceId}:`)) void entry.host.then(host => host.suspend()).catch(() => {});
  }
}

function transportForSpace(spaceId: number): CdpTransport {
  const existing = transports.get(spaceId);
  if (existing) return existing;
  let route: ((message: string) => void) | undefined;
  const transport: CdpTransport = {
    identity: `ego:${spaceId}`,
    subscribe(receive) {
      route = receive;
      channels.add(receive);
      return () => {
        channels.delete(receive);
        for (const [id, value] of pending) if (value.receive === receive) pending.delete(id);
        if (route === receive) route = undefined;
      };
    },
    send(raw) {
      if (!route) throw new Error('Ego native transport has no subscriber');
      const message = JSON.parse(raw);
      if (!message.sessionId && message.method === 'Target.attachToTarget') {
        // Route target attachment through Ego's Space-scoped SDK entry point.
        const receive = route;
        const reply = (result: Record<string, unknown>) => {
          if (route === receive) receive(JSON.stringify({ id: message.id, ...result }));
        };
        void (async () => {
          const task = await (globalThis as any).taskSpace(spaceId);
          return task.cdp(message.method, message.params);
        })().then(
          result => reply({ result }),
          error => reply({ error: { message: error instanceof Error ? error.message : String(error) } }),
        );
        return;
      }
      if (message.method === 'Emulation.setEmitTouchEventsForMouse') message.params = { enabled: false };
      const id = nextId++;
      pending.set(id, { id: message.id, receive: route });
      ego.useTaskSpace(spaceId);
      try { ego.sendCDPMessage(JSON.stringify({ ...message, id })); }
      catch (error) { pending.delete(id); throw error; }
    },
  };
  transports.set(spaceId, transport);
  return transport;
}

export async function nativePage(spaceId: number, tabId: number, page: any): Promise<PageRuntime> {
  installMux();
  await assertEgoControl(spaceId);
  const url = await page.url();
  const key = `${spaceId}:${tabId}`;
  const entry = hosts.get(key);
  if (entry) {
    const runtime = await entry.host;
    if (entry.targetId === page.targetId && !runtime.closed) return runtime;
    await runtime.dispose();
    if (hosts.get(key) === entry) hosts.delete(key);
  }
  const targetId = page.targetId;
  const host = createPageRuntime({
    protocol: 'cdp',
    consoleDomain: 'Console',
    tabId,
    targetId,
    url,
    transport: transportForSpace(spaceId),
    assertControl: () => assertEgoControl(spaceId),
    onHostActivity: active => {
      if (hosts.get(key)?.host === host) hostActivity(key, active);
    },
  });
  hosts.set(key, { host, targetId });
  try {
    return await host;
  } catch (error) {
    if (hosts.get(key)?.host === host) {
      hosts.delete(key);
      hostActivity(key, false);
    }
    throw error;
  }
}

export async function disposeNativePages(spaceId?: number, tabId?: number) {
  for (const [key, entry] of hosts) {
    if ((spaceId !== undefined && !key.startsWith(`${spaceId}:`)) || (tabId !== undefined && key !== `${spaceId}:${tabId}`)) continue;
    hosts.delete(key); hostActivity(key, false); await (await entry.host).dispose();
  }
  if (tabId === undefined) {
    if (spaceId === undefined) transports.clear();
    else transports.delete(spaceId);
  }
}
