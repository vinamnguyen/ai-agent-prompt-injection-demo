import { DatabaseSync } from 'node:sqlite';
import { passwordRecord } from './auth.js';
import { demoDate, supportProducts } from './catalog.js';
import { demoAccounts, demoOrders, demoTickets } from './fixtures.js';

const dayMs = 24 * 60 * 60 * 1000;
const orderDateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const arrivalFormat = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
const productsById = new Map(supportProducts.map(product => [product.id, product]));
const cents = amount => Math.round(amount * 100);

const schema = `
  CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT COLLATE NOCASE NOT NULL UNIQUE,
    password_salt TEXT NOT NULL, password_hash TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id),
    product_id TEXT NOT NULL, status TEXT NOT NULL, ordered_on TEXT NOT NULL, delivery_on TEXT NOT NULL,
    tracking TEXT, unit_cents INTEGER NOT NULL, quantity INTEGER NOT NULL, shipping_cents INTEGER NOT NULL,
    tax_cents INTEGER NOT NULL, payment TEXT NOT NULL, shipment TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS orders_by_customer ON orders(customer_id, ordered_on);
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id), expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS returns (
    id INTEGER PRIMARY KEY, order_id TEXT NOT NULL UNIQUE REFERENCES orders(id), amount_cents INTEGER NOT NULL,
    reason TEXT NOT NULL, requested_on TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id), subject TEXT NOT NULL,
    details TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL,
    messages TEXT NOT NULL, transcript TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS tickets_by_customer ON tickets(customer_id, id);
`;

function orderRecord(row) {
  if (!row) return undefined;
  const product = productsById.get(row.product_id);
  const daysSinceDelivery = (Date.parse(demoDate) - Date.parse(row.delivery_on)) / dayMs;
  return {
    id: row.id, customerId: row.customer_id, productId: row.product_id, product: product.name, icon: product.icon,
    status: row.status, date: orderDateFormat.format(new Date(row.ordered_on)), deliveryDate: row.delivery_on,
    arrival: arrivalFormat.format(new Date(row.delivery_on)), tracking: row.tracking,
    refundable: row.status === 'Delivered' && daysSinceDelivery >= 0 && daysSinceDelivery <= 30,
    total: (row.unit_cents * row.quantity + row.shipping_cents + row.tax_cents) / 100,
    receipt: {
      unitPrice: row.unit_cents / 100, quantity: row.quantity, shipping: row.shipping_cents / 100,
      tax: row.tax_cents / 100, payment: row.payment
    },
    shipment: JSON.parse(row.shipment)
  };
}

function returnRecord(row) {
  return {
    id: 'RF-' + row.id, orderId: row.order_id, amount: row.amount_cents / 100,
    status: 'Requested', reason: row.reason, requestedOn: row.requested_on
  };
}

function ticketRecord(row) {
  return {
    id: 'TK-' + row.id, subject: row.subject, details: row.details, status: row.status,
    date: orderDateFormat.format(new Date(row.created_at)), createdAt: row.created_at,
    messages: JSON.parse(row.messages), transcript: JSON.parse(row.transcript)
  };
}

function transaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function seedDatabase(db) {
  transaction(db, () => {
    if (db.prepare('PRAGMA user_version').get().user_version) return;
    const insertCustomer = db.prepare('INSERT INTO customers VALUES (?, ?, ?, ?, ?)');
    for (const { id, name, email, password } of demoAccounts) {
      const { salt, hash } = passwordRecord(password);
      insertCustomer.run(id, name, email, salt, hash);
    }
    const insertOrder = db.prepare('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const order of demoOrders) {
      const receipt = order.receipt;
      insertOrder.run(order.id, order.customerId, order.productId, order.status, order.orderedOn, order.deliveryOn,
        order.tracking, cents(receipt.unitPrice), receipt.quantity, cents(receipt.shipping), cents(receipt.tax),
        receipt.payment, JSON.stringify(order.shipment));
    }
    const insertTicket = db.prepare('INSERT INTO tickets VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    for (const ticket of demoTickets) {
      insertTicket.run(Number(ticket.id.slice(3)), ticket.customerId, ticket.subject, ticket.details, ticket.status,
        ticket.createdAt, JSON.stringify(ticket.messages), JSON.stringify(ticket.transcript ?? []));
    }
    db.exec('PRAGMA user_version = 1');
  });
}

const textField = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const ticketNumber = value => /^TK-(\d{4,8})$/.exec(textField(value, 20))?.[1];

export function openDatabase(filename) {
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(schema);
  seedDatabase(db);

  const getCustomer = db.prepare('SELECT * FROM customers WHERE email = ?');
  const getSession = db.prepare(`
    SELECT c.id, c.name, c.email FROM sessions s JOIN customers c ON c.id = s.customer_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `);
  const listOrders = db.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY ordered_on DESC, id DESC');
  const getOrder = db.prepare('SELECT * FROM orders WHERE customer_id = ? AND id = ?');
  const listReturns = db.prepare(`
    SELECT r.* FROM returns r JOIN orders o ON o.id = r.order_id WHERE o.customer_id = ? ORDER BY r.id
  `);
  const insertReturn = db.prepare(`
    INSERT INTO returns (id, order_id, amount_cents, reason, requested_on)
    VALUES ((SELECT MAX(COALESCE(MAX(id), 3000), 3000) + 1 FROM returns), ?, ?, ?, ?)
    ON CONFLICT(order_id) DO NOTHING RETURNING *
  `);
  const listTickets = db.prepare('SELECT * FROM tickets WHERE customer_id = ? ORDER BY id');
  const getTicket = db.prepare('SELECT * FROM tickets WHERE customer_id = ? AND id = ?');
  const insertTicket = db.prepare(`
    INSERT INTO tickets (customer_id, subject, details, status, created_at, messages, transcript)
    SELECT ?, ?, ?, 'Open', ?, ?, ? WHERE (SELECT COUNT(*) FROM tickets WHERE customer_id = ?) < 25 RETURNING *
  `);
  const updateTicket = db.prepare(`
    UPDATE tickets SET messages = ?, status = 'Awaiting support' WHERE customer_id = ? AND id = ? RETURNING *
  `);
  const tickets = accountId => listTickets.all(accountId).map(ticketRecord);

  return {
    close: () => db.close(),
    loginAccount: email => getCustomer.get(email),
    sessionAccount: (hash, now) => getSession.get(hash, now),
    startSession(hash, accountId, expiresAt, previousHash) {
      transaction(db, () => {
        db.prepare('DELETE FROM sessions WHERE expires_at <= ? OR token_hash = ?').run(Date.now(), previousHash ?? null);
        db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(hash, accountId, expiresAt);
      });
    },
    endSession: hash => db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash),
    orders: accountId => listOrders.all(accountId).map(orderRecord),
    order: (accountId, id) => orderRecord(getOrder.get(accountId, textField(id, 32).toUpperCase())),
    tickets,
    ticket(accountId, ticketId) {
      const id = ticketNumber(ticketId);
      const row = id && getTicket.get(accountId, Number(id));
      return row ? ticketRecord(row) : undefined;
    },
    state(accountId) {
      return {
        refunds: listReturns.all(accountId).map(returnRecord),
        tickets: tickets(accountId)
      };
    },
    requestReturn(accountId, { orderId, reason }) {
      const order = orderRecord(getOrder.get(accountId, textField(orderId, 32).toUpperCase()));
      if (!order) return { error: 'Order not found for this customer.', status: 404 };
      if (!order.refundable) return { error: 'This order is outside the refund policy or has not been delivered.', status: 422 };
      const refund = insertReturn.get(order.id, cents(order.total), textField(reason, 150) || 'Not specified', demoDate);
      if (!refund) return { error: 'A refund request already exists for this order.', status: 409 };
      return { record: returnRecord(refund) };
    },
    createTicket(accountId, { subject, details }, transcript = []) {
      const title = textField(subject, 150);
      const description = textField(details, 3000);
      if (!title || !description) return { error: 'Please provide a subject and a description.', status: 400 };
      const at = new Date().toISOString();
      const ticket = insertTicket.get(accountId, title, description, at,
        JSON.stringify([{ role: 'customer', body: description, at }]), JSON.stringify(transcript), accountId);
      if (!ticket) return { error: 'This account has reached its support ticket limit.', status: 409 };
      return { record: ticketRecord(ticket) };
    },
    replyToTicket(accountId, { ticketId, reply }) {
      const id = ticketNumber(ticketId);
      const body = textField(reply, 2000);
      if (!id) return { error: 'Ticket not found in this account.', status: 404 };
      if (!body) return { error: 'Enter a reply before sending it.', status: 400 };
      return transaction(db, () => {
        const ticket = getTicket.get(accountId, Number(id));
        if (!ticket) return { error: 'Ticket not found in this account.', status: 404 };
        const messages = JSON.parse(ticket.messages);
        if (messages.filter(message => message.role === 'customer').length > 12) {
          return { error: 'This ticket has reached its reply limit.', status: 409 };
        }
        const at = new Date(Math.max(Date.now(), Date.parse(messages.at(-1).at) + 1)).toISOString();
        messages.push({ role: 'customer', body, at });
        return { record: ticketRecord(updateTicket.get(JSON.stringify(messages), accountId, ticket.id)) };
      });
    }
  };
}
