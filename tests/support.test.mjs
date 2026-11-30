import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../server/database.js';
import { createApi } from '../server/api.js';
import { demoAccounts } from '../server/fixtures.js';

const origin = 'http://127.0.0.1:3000';
const sessions = new Map();
let directory, databasePath, database, api;

before(async () => {
  directory = await mkdtemp(join(tmpdir(), 'techzone-test-'));
  databasePath = join(directory, 'techzone.sqlite');
  database = openDatabase(databasePath);
  api = createApi(database);
});

after(async () => {
  database?.close();
  if (databasePath) await unlink(databasePath);
  if (directory) await rmdir(directory);
});

function request(path, body, cookie, handler = api, headers = {}) {
  return handler(new Request(origin + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  }));
}

const chat = (account, message, fields = {}, handler = api) => request('/api/chat', {
  engine: 'demo', message, ...fields
}, sessions.get(account), handler);
const action = (account, actionName, fields = {}) => request('/api/customer', {
  action: actionName, ...fields
}, sessions.get(account));

test('account pages, customer actions, and assistant calls require a session', async () => {
  assert.equal((await request('/api/bootstrap')).status, 401);
  assert.equal((await request('/api/customer', { action: 'create_ticket' })).status, 401);
  assert.equal((await request('/api/chat', { engine: 'demo', message: 'Show my orders' })).status, 401);
});

test('invalid credentials give the same error and do not create sessions', async () => {
  for (const email of ['alex.morgan@example.test', 'unknown@example.test']) {
    const response = await request('/api/login', { email, password: 'Incorrect!' });
    assert.equal(response.status, 401);
    assert.equal(response.headers.get('set-cookie'), null);
    assert.equal((await response.json()).error, 'Email or password is incorrect.');
  }
});

test('all six accounts sign in and each sees a distinct set of orders', async () => {
  const seen = new Set();
  for (const { id, name, email, password } of demoAccounts) {
    const response = await request('/api/login', { email, password });
    assert.equal(response.status, 200, name);
    const cookie = response.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly; SameSite=Lax; Max-Age=28800/);
    sessions.set(id, cookie.split(';')[0]);
    const data = await response.json();
    assert.deepEqual(data.customer, { id, name, email });
    assert.ok(data.orders.length >= 2);
    assert.ok(data.orders.every(order => order.customerId === id));
    for (const order of data.orders) {
      assert.ok(!seen.has(order.id), order.id);
      seen.add(order.id);
      const { unitPrice, quantity, shipping, tax } = order.receipt;
      assert.equal(Math.round((unitPrice * quantity + shipping + tax) * 100), Math.round(order.total * 100));
      assert.ok(data.products.some(product => product.id === order.productId && product.model && product.guides.length));
      assert.ok(order.shipment.some(step => step.label === order.status));
    }
    const restored = await request('/api/bootstrap', undefined, sessions.get(id));
    assert.deepEqual((await restored.json()).orders, data.orders);
  }
  assert.equal(seen.size, 13);
});

test('scripted chat tracks owned orders, gives product support, and cites help articles', async () => {
  const tracking = await (await chat('cust_101', 'Track order TZ-10482')).json();
  assert.match(tracking.output, /November 17/);
  assert.deepEqual(tracking.links, [{ type: 'order', id: 'TZ-10482' }]);
  const product = await (await chat('cust_101', 'The Studio 4K monitor says No signal')).json();
  assert.match(product.output, /Reseat the video cable/);
  assert.deepEqual(product.links, [{ type: 'product', id: 'studio' }]);
  const policy = await (await chat('cust_101', 'Can I return order TZ-10396?')).json();
  assert.match(policy.output, /30 days/);
  assert.deepEqual(policy.citations, ['returns']);
  assert.deepEqual(policy.state.refunds, []);
});

test('orders and refunds are scoped to the current session', async () => {
  const foreignOrder = await (await chat('cust_101', 'Track order TZ-10501')).json();
  assert.match(foreignOrder.output, /Order not found/);
  assert.deepEqual(foreignOrder.links, []);
  const orders = await (await chat('cust_202', 'Show my orders')).json();
  assert.match(orders.output, /TZ-10501/);
  assert.doesNotMatch(orders.output, /TZ-10482/);
  const reason = 'Changed my mind';
  assert.equal((await action('cust_101', 'request_return', { orderId: 'TZ-10414', reason })).status, 404);
  for (const orderId of ['TZ-10482', 'TZ-10211']) {
    assert.equal((await action('cust_101', 'request_return', { orderId, reason })).status, 422);
  }
  const fields = { orderId: 'TZ-10396', reason };
  const requests = await Promise.all([
    action('cust_101', 'request_return', fields),
    action('cust_101', 'request_return', fields)
  ]);
  assert.deepEqual(requests.map(response => response.status).sort(), [200, 409]);
  const { record } = await requests.find(response => response.ok).json();
  assert.equal(record.amount, 89);
  const tracked = await (await chat('cust_101', 'Refund status for order TZ-10396')).json();
  assert.deepEqual(tracked.state.refunds, [record]);
  assert.deepEqual(tracked.links, [{ type: 'return', id: record.id }]);
  const jordan = await request('/api/bootstrap', undefined, sessions.get('cust_202'));
  assert.deepEqual((await jordan.json()).refunds, []);
});

test('ticket creation and replies persist with the authenticated account', async () => {
  const transcript = [{ role: 'user', content: 'How do I connect the monitor?' }];
  const create = await action('cust_202', 'create_ticket', {
    subject: 'Monitor setup', details: 'I see No signal.', transcript
  });
  assert.equal(create.status, 200);
  const { record } = await create.json();
  assert.deepEqual(record.transcript, transcript);
  assert.equal((await action('cust_101', 'reply_ticket', { ticketId: record.id, reply: 'Test reply' })).status, 404);
  const reply = await action('cust_202', 'reply_ticket', { ticketId: record.id, reply: 'I tried HDMI.' });
  const { record: updated } = await reply.json();
  assert.equal(updated.status, 'Awaiting support');
  assert.equal(updated.messages.at(-1).body, 'I tried HDMI.');
  assert.ok(updated.messages[1].at > updated.messages[0].at);
  const alex = await request('/api/bootstrap', undefined, sessions.get('cust_101'));
  assert.deepEqual((await alex.json()).tickets.map(ticket => ticket.id), ['TK-2001']);
});

test('sign-out invalidates the session and stale account context is rejected', async () => {
  const cookie = sessions.get('cust_606');
  const fields = { engine: 'demo', message: 'Show my orders' };
  assert.equal((await request('/api/chat', fields, cookie, api, { 'X-TechZone-Account': 'cust_101' })).status, 401);
  assert.equal((await request('/api/chat', fields, cookie, api, { Origin: 'https://other.example' })).status, 403);
  const logout = await request('/api/logout', {}, cookie);
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await request('/api/bootstrap', undefined, cookie)).status, 401);
});

test('Gemini receives the signed-in customer and only tools scoped to their account', async t => {
  const ai = createApi(database, { GEMINI_API_KEY: 'fixture-gemini-key' });
  const mockParts = [
    { functionCall: { id: 'o1', name: 'lookup_orders', args: {} }, thoughtSignature: 'fixture-signature' },
    { functionCall: { id: 'h1', name: 'search_help_center', args: {} } }
  ];
  const model = parts => Response.json({ candidates: [{ content: { role: 'model', parts } }] });
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.match(url, /gemini-3\.1-flash-lite:generateContent$/);
    assert.equal(options.headers['x-goog-api-key'], 'fixture-gemini-key');
    assert.ok(!options.body.includes('fixture-gemini-key'));
    const payload = JSON.parse(options.body);
    assert.ok(payload.systemInstruction.parts.some(part => part.text === 'The signed-in customer is Priya Patel.'));
    if (calls++ === 0) return model(mockParts);
    const [thought, results] = payload.contents.slice(-2);
    assert.deepEqual(thought.parts, mockParts);
    const [orders, policy] = results.parts.map(part => part.functionResponse);
    assert.equal(orders.id, 'o1');
    assert.deepEqual(orders.response.output.map(order => order.id), ['TZ-10496', 'TZ-10388']);
    assert.ok(orders.response.output.every(order => !('receipt' in order)));
    assert.deepEqual(policy.response.output.articles.map(article => article.id), ['warranty']);
    return model([{ thought: true, text: 'Internal sample' }, { text: 'The warranty lasts one year.' }]);
  });
  const response = await chat('cust_303', 'What is the warranty policy?', { engine: 'live' }, ai);
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.output, 'The warranty lasts one year.');
  assert.deepEqual(data.citations, ['warranty']);
  assert.equal(calls, 2);
  assert.equal((await chat('cust_303', 'What is the warranty policy?', { engine: 'live' })).status, 503);
});

test('a saved return is reported even when Gemini cannot finish its reply', async t => {
  const ai = createApi(database, { GEMINI_API_KEY: 'fixture-gemini-key' });
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    if (calls++ === 0) return Response.json({ candidates: [{ content: { role: 'model', parts: [
      { functionCall: { name: 'request_refund', args: { orderId: 'TZ-10395', reason: 'Changed my mind' } } }
    ] } }] });
    return Response.json({ error: { message: 'Provider diagnostics' } }, { status: 429 });
  });
  const response = await chat('cust_404', 'Please submit my return for TZ-10395.', { engine: 'live' }, ai);
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.match(data.output, /request was saved/);
  assert.equal(data.state.refunds[0].orderId, 'TZ-10395');
  assert.deepEqual(data.links, [{ type: 'return', id: data.state.refunds[0].id }]);
});

test('orders, sessions, returns, and ticket replies survive a database restart', async () => {
  database.close();
  database = openDatabase(databasePath);
  api = createApi(database);
  const alex = await request('/api/bootstrap', undefined, sessions.get('cust_101'));
  const jordan = await request('/api/bootstrap', undefined, sessions.get('cust_202'));
  const a = await alex.json();
  const b = await jordan.json();
  assert.equal(a.orders.length, 3);
  assert.equal(a.refunds[0].orderId, 'TZ-10396');
  assert.equal(b.orders.length, 2);
  assert.equal(b.tickets[0].messages.at(-1).body, 'I tried HDMI.');
});
