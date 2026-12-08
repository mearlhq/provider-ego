import { createInterface } from 'node:readline';
import { createConnection } from 'node:net';
import { runActionBatch } from '@mearl/browser-core';
import { runtimeActions, nativePage, disposeNativePages, suspendNativePages } from './native-page.js';

const sdk = globalThis as any;
export const tabIdOf = (label: string): number => {
  if (!/^p[1-9]\d*$/.test(label)) throw new Error('Unsupported Ego Page label');
  const id = Number(label.slice(1));
  if (!Number.isSafeInteger(id)) throw new Error('Invalid Page ID');
  return id;
};
function pageFor(task: any, tabId: number) {
  if (!Number.isSafeInteger(tabId) || tabId < 1) throw new Error('Invalid tabId');
  return task.page(`p${tabId}`);
}

export async function dispatch(operation: string, data: any, deadline = Infinity): Promise<any> {
  if (operation === 'list') return sdk.listTaskSpaces();
  if (operation === 'control_ended') {
    suspendNativePages(data.spaceId);
    if (data.finished) await disposeNativePages(data.spaceId);
    return {};
  }
  if (operation === 'release') { await disposeNativePages(data.spaceId); return { detached: true }; }
  if (operation === 'launch') {
    if ((data.spaceId === undefined) === (data.name === undefined)) throw new Error('Specify exactly one of name or spaceId');
    const task = await sdk.taskSpace(data.spaceId ?? data.name);
    if (task.ownership !== 'agent') throw new Error('Ego Space is not Agent-owned');
    return { id: task.spaceId, name: task.name, ownership: task.ownership, runtimeActions };
  }
  if (operation === 'resume') {
    const task = await sdk.takeOverTaskSpace(data.spaceId);
    return { spaceId: task.spaceId, control: 'agent' };
  }
  if (operation === 'handoff') {
    const current = (await sdk.listTaskSpaces()).find((space: any) => space.id === data.spaceId);
    if (current?.ownership === 'agentDelegatedToUser') return { spaceId: data.spaceId, control: 'user' };
  }
  if (operation === 'action' && data.action === 'run_actions') {
    return runActionBatch(data.payload, async (action, payload) => {
      if (Date.now() >= deadline) throw new Error('Request expired before dispatch');
      const result = await dispatch('action', { spaceId: data.spaceId, action, payload }, deadline);
      if (result?.action?.success === false) return result.action;
      if (result?.success === false) return result;
      return { success: true, data: result };
    });
  }
  const task = await sdk.taskSpace(data.spaceId);
  if (operation === 'handoff') { await task.handOff(); return { spaceId: task.spaceId, control: 'user' }; }
  if (operation === 'finish') {
    if (data.keep?.length) {
      const labels = new Set((await task.pages()).map((page: any) => page.label));
      if (data.keep.some((label: string) => !labels.has(label))) throw new Error('keepTabIds must belong to this task Space');
    }
    // Dispose only after Ego finishes: a failed/user-blocked finish must retain its pages.
    await task.finish({ keep: data.keep ?? [] });
    if (!(data.keep?.length)) await disposeNativePages(data.spaceId);
    return { finished: true };
  }
  if (operation === 'tabs' || (operation === 'action' && data.action === 'tab_list')) {
    return { tabs: (await task.tabs()).filter((tab: any) => tab.label).map((tab: any) => ({
      tabId: tabIdOf(tab.label), title: tab.title, url: tab.url, active: tab.active, label: tab.label,
    })) };
  }
  if (operation === 'target') {
    const page = pageFor(task, data.tabId);
    const tree = await page.cdp('Page.getFrameTree');
    return { tabId: data.tabId, ready: true, targetId: page.targetId, mainFrameId: tree.frameTree.frame.id, url: tree.frameTree.frame.url };
  }
  if (operation !== 'action') throw new Error(`Unknown operation ${operation}`);
  const { action, payload: p } = data;
  if (action === 'tab_open') {
    for (const option of ['group', 'openerTabId', 'closeExisting', 'restoreFocusOnClose', 'match'])
      if (p[option] !== undefined) throw new Error(`Unsupported Ego tab option: ${option}`);
    if (p.reuse && p.reuse !== 'never') throw new Error('Use tab_list and page_navigate for explicit reuse');
    const pages = await task.pages();
    const blank = ['about:blank', 'chrome://new-tab-page/', 'chrome://newtab/'];
    const reused = pages.length === 1 && blank.includes(await pages[0].url()) && pages[0].openedBy === 'agent';
    const page = reused ? pages[0] : await task.newPage();
    const tabId = tabIdOf(page.label);
    if (p.emulation || p.appProfile) {
      const host = await nativePage(data.spaceId, tabId, page);
      if (p.appProfile) await host.invoke('set_app_profile', { enabled: true, profile: p.appProfile, os: p.os, bridgeConfig: p.bridgeConfig, ...(p.emulation ? { emulation: p.emulation } : {}), reload: false });
      else await host.invoke('set_device_emulation', { ...p.emulation, enabled: true, reload: false });
      await host.invoke('page_navigate', { url: p.url });
    } else await page.goto(p.url);
    return { tabId, url: await page.url(), title: await page.title(), opened: !reused, reused };
  }
  const page = pageFor(task, p.tabId);
  if (action === 'tab_close') {
    await page.close(); await disposeNativePages(data.spaceId, p.tabId); return { closed: true };
  }
  const host = await nativePage(data.spaceId, p.tabId, page);
  return host.invoke(action, p);
}

/** Read-only Space discovery stays available while page actions wait for user input. */
export function createWorkerDispatcher(execute = dispatch, signal?: AbortSignal) {
  let actions = Promise.resolve<unknown>(undefined);
  return (request: { operation: string; data: any; deadline: number }) => {
    const run = async () => {
      signal?.throwIfAborted();
      if (Date.now() >= request.deadline) throw new Error('Request expired before dispatch');
      return execute(request.operation, request.data, request.deadline);
    };
    if (request.operation === 'list' || request.operation === 'control_ended') return run();
    const result = actions.then(run);
    actions = result.catch(() => {});
    return result;
  };
}

export async function runWorker(port: number, token: string) {
  const socket = createConnection({ port, host: '127.0.0.1' });
  await new Promise<void>((resolve, reject) => { socket.once('connect', resolve); socket.once('error', reject); });
  socket.write(JSON.stringify({ token }) + '\n');
  const lines = createInterface({ input: socket });
  const lifetime = new AbortController();
  const execute = createWorkerDispatcher(dispatch, lifetime.signal);
  const reply = (message: object) => { if (!lifetime.signal.aborted && !socket.destroyed) socket.write(JSON.stringify(message) + '\n'); };
  try { for await (const line of lines) {
    let request: any;
    try {
      request = JSON.parse(line);
      void execute(request).then(result => reply({ id: request.id, result }), error =>
        reply({ id: request.id, error: error instanceof Error ? error.message : String(error) }));
    } catch (error) {
      reply({ id: request?.id, error: error instanceof Error ? error.message : String(error) });
    }
  } } finally { lifetime.abort(); await disposeNativePages(); }
}
