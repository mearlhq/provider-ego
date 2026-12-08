import { expect, it, vi } from 'vitest';
const setup = vi.hoisted(() => ({ options: undefined as any, suspend: vi.fn(), dispose: vi.fn(), closed: false }));
vi.mock('@mearl/native-host/page-runtime', () => ({
  CDP_PAGE_CAPTURE_ACTIONS: ['tab_checkpoint', 'get_requests', 'get_logs'],
  CDP_PAGE_RUNTIME_ACTIONS: ['tab_checkpoint', 'get_requests', 'get_logs', 'page_call_tool'],
  createPageRuntime: async (options: any) => {
    setup.options = options;
    return { suspend: setup.suspend, dispose: setup.dispose, get closed() { return setup.closed; } };
  },
}));

it('multiplexes native replies without losing refreshed SDK callbacks or task selection', async () => {
  vi.useFakeTimers();
  let selected: number | undefined;
  const sent: any[] = [];
  const sdkReceive = vi.fn();
  const ego = { useTaskSpace: (id: number) => { selected = id; }, listTabs: vi.fn(async () => []),
    onCDPMessage: sdkReceive, onSendCDPMessageError: vi.fn(),
    sendCDPMessage: (raw: string) => { sent.push({ ...JSON.parse(raw), selected }); },
  };
  const cdp = vi.fn(async () => ({ sessionId: 'session' }));
  const taskSpace = vi.fn(async () => ({ cdp }));
  vi.stubGlobal('ego', ego);
  vi.stubGlobal('taskSpace', taskSpace);
  const { nativePage, disposeNativePages } = await import('./native-page.js');
  const page = { targetId: undefined as string | undefined, url: async () => { page.targetId = 'target'; return 'https://example.test'; } };
  const first = await nativePage(9, 1, page);
  expect(setup.options.protocol).toBe('cdp');
  expect(setup.options.targetId).toBe('target');
  expect(setup.options.consoleDomain).toBe('Console');
  ego.listTabs.mockRejectedValueOnce(new Error('user has control'));
  await expect(setup.options.assertControl()).rejects.toThrow('user has control');
  expect(setup.suspend).toHaveBeenCalledOnce();
  ego.listTabs.mockClear();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(ego.listTabs).not.toHaveBeenCalled();
  setup.options.onHostActivity(true);
  await vi.advanceTimersByTimeAsync(250);
  expect(ego.listTabs).toHaveBeenCalledOnce();
  setup.options.onHostActivity(false);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(ego.listTabs).toHaveBeenCalledOnce();
  const transport = setup.options.transport;
  const receive = vi.fn();
  const unsubscribe = transport.subscribe(receive, vi.fn());
  transport.send(JSON.stringify({ id: 0, method: 'Target.attachToTarget', params: { targetId: 'target', flatten: true } }));
  await vi.waitFor(() => expect(receive).toHaveBeenCalledWith('{"id":0,"result":{"sessionId":"session"}}'));
  expect(taskSpace).toHaveBeenCalledWith(9);
  expect(cdp).toHaveBeenCalledWith('Target.attachToTarget', { targetId: 'target', flatten: true });
  expect(sent).toHaveLength(0);
  receive.mockClear();
  transport.send(JSON.stringify({ id: 1, sessionId: 'session', method: 'Runtime.enable' }));
  expect(sent[0]).toMatchObject({ selected: 9, sessionId: 'session' });
  expect(sent[0].id).not.toBe(1);
  ego.onCDPMessage(JSON.stringify({ id: sent[0].id, result: {} }));
  expect(JSON.parse(receive.mock.calls[0][0]).id).toBe(1);
  const refreshed = vi.fn();
  ego.onCDPMessage = refreshed;
  ego.sendCDPMessage(JSON.stringify({ id: 25, method: 'Target.getTargets' }));
  ego.onCDPMessage(JSON.stringify({ id: 25, result: {} }));
  expect(refreshed).toHaveBeenCalledOnce();
  ego.onCDPMessage(JSON.stringify({ method: 'Page.loadEventFired', sessionId: 'session', params: {} }));
  expect(receive).toHaveBeenCalledTimes(2);
  transport.send(JSON.stringify({ id: 2, method: 'Emulation.setEmitTouchEventsForMouse', params: { enabled: true } }));
  expect(sent.at(-1).params).toEqual({ enabled: false });
  unsubscribe();
  const keptPage = { targetId: 'kept-target', url: async () => 'https://example.test/result' };
  const kept = await nativePage(9, 2, keptPage);
  expect(setup.options.transport).toBe(transport);
  expect(await nativePage(9, 2, keptPage)).toBe(kept);
  expect(setup.dispose).not.toHaveBeenCalled();
  setup.closed = true;
  expect(await nativePage(9, 1, page)).not.toBe(first);
  setup.closed = false;
  expect(setup.dispose).toHaveBeenCalledOnce();
  await disposeNativePages();
  expect(setup.dispose).toHaveBeenCalledTimes(3);
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
