import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { decodeCaptureCursor } from '@mearl/browser-core';
import { createProviderRuntime } from '@mearl/provider';
import { createEgoProvider } from '../dist/provider.js';
import { EgoBridge } from '../dist/bridge.js';

const runId = randomUUID().slice(0, 8);
const waiting = Promise.withResolvers();
const server = createServer((request, response) => {
  if (request.url === '/a/waiting') {
    response.writeHead(204).end();
    waiting.resolve();
    return;
  }
  const marker = request.url === '/a' ? 'A' : request.url === '/b' ? 'B' : undefined;
  if (!marker) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  response.end(`<!doctype html><title>Mearl fixture ${marker}</title><main id="ready">${marker}</main>`);
});
const bridge = new EgoBridge();
const runtime = createProviderRuntime(createEgoProvider(bridge));
const fixtures = [];

function bounded(promise, message, timeout = 7000) {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), timeout); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

async function openFixture(marker) {
  const name = `Mearl control fixture ${runId} ${marker}`;
  const { browserId } = await runtime.launch({ name });
  const fixture = { browserId, name, handedOff: false };
  fixtures.push(fixture);
  const url = `http://127.0.0.1:${server.address().port}/${marker.toLowerCase()}`;
  const invoke = (action, data) => runtime.invokeAction({ browserId, action, data, deadline: Date.now() + 25_000 });
  const { tabId } = await invoke('tab_open', { url });
  const action = (name, data) => invoke(name, { ...data, tabId });
  const evaluate = async expression => (await action('page_eval', { expression })).result;
  const inspect = () => evaluate('[document.querySelector("#ready")?.textContent, window.fixtureWrite ?? null]');
  const control = operation => runtime.control({ browserId, operation });
  console.log(`Created ${name} (tab ${tabId})`);
  return Object.assign(fixture, { tabId, action, evaluate, inspect, control });
}

let failure;
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const a = await openFixture('A');
  const b = await openFixture('B');
  assert.notEqual(a.browserId, b.browserId);
  assert.equal(a.tabId, b.tabId, 'The fixture must exercise two Spaces with the same numeric tab ID');
  assert.deepEqual(await a.inspect(), ['A', null]);
  assert.deepEqual(await b.inspect(), ['B', null]);
  const inspected = await a.action('page_inspect', { selector: '#ready' });
  assert.equal(inspected.count, 1);
  const batch = await a.action('run_actions', { actions: [{ action: 'page_eval', data: { expression: '2 + 3' } }] });
  assert.equal(batch.completedSteps, 1);
  assert.equal(batch.results[0].data.result, 5);
  const nativeDrag = await a.action('page_drag', { from: { x: 20, y: 20 }, to: { x: 40, y: 40 }, dragMode: 'dom' });
  assert.equal(nativeDrag.dragged, true);
  const firstCapture = decodeCaptureCursor((await a.action('tab_checkpoint')).cursor);
  const { cursor: eventCursor } = await a.action('capture_checkpoint');
  assert.equal(decodeCaptureCursor(eventCursor).generation, firstCapture.generation);
  assert.ok(Array.isArray((await a.action('get_events', { after: eventCursor })).events));
  const controlCapture = decodeCaptureCursor((await b.action('tab_checkpoint')).cursor);
  assert.notEqual(firstCapture.generation, controlCapture.generation);

  const pending = a.evaluate('fetch("/a/waiting").then(() => new Promise(() => {}))')
    .then(result => ({ result }), error => ({ error }));
  await bounded(Promise.race([waiting.promise, pending.then(() => {
    throw new Error('Page action settled before it reached the fixture');
  })]), 'The pending PageRuntime action did not reach the fixture');
  const start = Date.now();
  assert.equal((await bounded(a.control('handoff'), 'Handoff did not bypass the pending action')).control, 'user');
  a.handedOff = true;
  const interrupted = await bounded(pending, 'The in-flight page action survived handoff');
  assert.match(interrupted.error?.message ?? '', /control ended|EXTERNAL_CONTROL_PAUSED|EGO_TASK_SPACE.*CONTROL/i);
  console.log(`Handoff canceled the in-flight action in ${Date.now() - start} ms`);

  await assert.rejects(a.evaluate('window.fixtureWrite = "denied"'), /EXTERNAL_CONTROL_PAUSED|EGO_TASK_SPACE.*CONTROL/i);
  assert.deepEqual(await b.inspect(), ['B', null]);
  assert.equal(decodeCaptureCursor((await b.action('tab_checkpoint')).cursor).generation, controlCapture.generation);

  assert.equal((await a.control('resume')).control, 'agent');
  a.handedOff = false;
  assert.deepEqual(await a.inspect(), ['A', null]);
  assert.notEqual(decodeCaptureCursor((await a.action('tab_checkpoint')).cursor).generation, firstCapture.generation);
  assert.equal(await a.evaluate('window.fixtureWrite = "resumed"'), 'resumed');
  assert.deepEqual(await b.inspect(), ['B', null]);
  console.log('PASS: revoked writes were blocked, the original page resumed, and the second Space kept its own page and capture lease');
} catch (error) {
  failure = error;
} finally {
  // Only close newly created fixtures. Resume a fixture for cleanup only after this run handed it off.
  const errors = [];
  for (const fixture of fixtures.reverse()) {
    try {
      if (fixture.handedOff) await runtime.control({ browserId: fixture.browserId, operation: 'resume' });
      const finished = await runtime.control({ browserId: fixture.browserId, operation: 'finish' });
      assert.equal(finished.control, 'finished');
      assert.ok(!(await runtime.listBrowsers()).some(browser => browser.browserId === fixture.browserId));
      console.log(`Closed ${fixture.name}`);
    } catch (error) {
      errors.push(new Error(`Could not close ${fixture.name}`, { cause: error }));
    }
  }
  bridge.close();
  server.closeAllConnections();
  server.close();
  if (errors.length) throw new AggregateError(failure ? [failure, ...errors] : errors, 'Ego fixture cleanup failed');
}
if (failure) throw failure;
