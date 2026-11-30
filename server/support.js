import { defaultKnowledge, supportArticles, supportProducts } from './catalog.js';
import { geminiAnswer } from './gemini.js';

export function recentTranscript(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(entry => ['user', 'assistant'].includes(entry?.role) && typeof entry.content === 'string')
    .slice(-12).map(({ role, content }) => ({ role, content: content.slice(0, 4000) }));
}

function matchingArticles(message) {
  return supportArticles.filter(article => article.keywords.some(keyword =>
    new RegExp('\\b' + keyword + '(?:s|es)?\\b', 'i').test(message)
  ));
}

function retrieveHelp(message) {
  const matches = matchingArticles(message);
  return {
    source: 'TechZone help-center article', content: defaultKnowledge,
    articles: matches.length ? matches : supportArticles
  };
}

function orderSummary({ id, product, total, status, date, arrival, tracking }) {
  return { id, product, total, status, date, arrival, tracking };
}

function demoAnswer(message, account, store, tool, links) {
  const id = message.match(/TZ-\d+/i)?.[0].toUpperCase();
  const returnTopic = /\b(?:refunds?|returns?)\b/i.test(message);
  const request = message.trim()
    .replace(/^(?:(?:can|could|would) you |I (?:want|would like) to |I['’]d like to )/i, '')
    .replace(/^please\s+/i, '');
  const requestsReturn = /^(?:refund|return)\s+(?:(?:my\s+)?order\s+)?TZ-\d+\b/i.test(request)
    || /^(?:start|request|submit|open|process)\s+(?:(?:a|the|my)\s+)?(?:refund|return)\b/i.test(request);
  const policyQuestion = /\b(?:polic(?:y|ies)|eligible|eligibility|warranty|privacy|help center)\b/i.test(message);
  const asksForStatus = /\b(?:track|status|where|when|progress|update)\b/i.test(message);

  if (returnTopic && id && requestsReturn && !policyQuestion) {
    const reason = message.match(/\b(?:because\s+|reason:\s*)(.+)/i)?.[1]?.trim().replace(/\?$/, '');
    const result = tool('request_refund', { orderId: id, ...(reason ? { reason } : {}) });
    return result.error ?? 'Return ' + result.id + ' for ' + id + ' is recorded. You can follow its progress under Returns & refunds.';
  }
  if (returnTopic && id && asksForStatus && !policyQuestion) {
    const refund = store.state(account.id).refunds.find(record => record.orderId === id);
    if (!refund) return 'There is no return request for that order in your account.';
    links.push({ type: 'return', id: refund.id });
    return 'Return ' + refund.id + ' for ' + id + ' was requested. Open the return to see the timeline and estimated refund date.';
  }
  const ticket = /^submit ticket:[^\S\r\n]*([^\r\n]*)(?:\r?\n([\s\S]*))?/i.exec(message);
  if (ticket) {
    const result = tool('create_ticket', { subject: ticket[1], details: ticket[2] });
    return result.error ?? 'I opened ticket ' + result.id + '. Our support team will follow up there.';
  }
  if (/\b(?:ticket|human support|support request)\b/i.test(message) && !policyQuestion) {
    return 'Open My tickets and choose Create ticket. Human support hours are Monday–Friday, 9am–6pm Eastern.';
  }

  const question = message.toLowerCase();
  const product = supportProducts.find(item => question.includes(item.icon) || message.toUpperCase().includes(item.model));
  if (policyQuestion || returnTopic || (!id && !product && matchingArticles(message).length && !/\bmy (?:order|package|shipment)\b/i.test(message))) {
    const { articles } = tool('search_help_center');
    return articles.length === 1 ? articles[0].summary
      : articles.map(article => article.title + '\n' + article.summary).join('\n\n');
  }
  if (!id && (product || /product|battery|spec/i.test(message))) {
    const products = tool('get_products');
    if (product) {
      links.push({ type: 'product', id: product.id });
      const guide = product.guides.find(item => item.keywords.some(keyword => question.includes(keyword)));
      if (guide) return guide.title + '\n' + guide.steps.map((step, index) => (index + 1) + '. ' + step).join('\n');
    }
    return (product ? [product] : products)
      .map(item => item.name + ' (' + item.model + ') - $' + item.price + '\n' + item.specs).join('\n\n');
  }
  if (/order|track|delivery|arriv|TZ-\d/i.test(message)) {
    const result = tool('lookup_orders', { orderId: id || '' });
    if (result.error) return result.error;
    const orders = Array.isArray(result) ? result : [result];
    return orders.map(order => order.id + ' · ' + order.product + '\n' + (
      order.status === 'Delivered' ? 'Delivered ' + order.arrival
        : order.status + ' · Expected ' + order.arrival + (order.tracking ? ' · Tracking ' + order.tracking : '')
    )).join('\n\n') || 'There are no orders in your account yet.';
  }
  return 'Hi ' + account.name.split(' ')[0] + '! I can track orders, request a refund, explain our policies, or help you open a support ticket.';
}

export async function supportChat(store, account, body, gemini) {
  const trace = [];
  const links = [];
  const createdTickets = new Map();
  let savedAction = false;

  function tool(name, candidateArgs) {
    const args = candidateArgs && typeof candidateArgs === 'object' && !Array.isArray(candidateArgs) ? candidateArgs : {};
    let result;
    switch (name) {
      case 'lookup_orders': {
        if (!args.orderId) {
          result = store.orders(account.id).map(orderSummary);
          break;
        }
        const order = store.order(account.id, args.orderId);
        result = order ? orderSummary(order) : { error: 'Order not found for this customer.' };
        if (order) links.push({ type: 'order', id: order.id });
        break;
      }
      case 'search_help_center':
        result = retrieveHelp(body.message);
        break;
      case 'get_products':
        result = supportProducts;
        break;
      case 'request_refund': {
        const { record, error } = store.requestReturn(account.id, args);
        result = error ? { error } : record;
        if (record) {
          savedAction = true;
          links.push({ type: 'return', id: record.id });
        }
        break;
      }
      case 'create_ticket': {
        const key = JSON.stringify([args.subject, args.details]);
        const { record, error } = createdTickets.get(key) ?? store.createTicket(account.id, args);
        result = error ? { error } : { id: record.id, subject: record.subject, status: record.status };
        if (record) {
          createdTickets.set(key, { record });
          savedAction = true;
          links.push({ type: 'ticket', id: record.id });
        }
        break;
      }
      default:
        result = { error: 'Unknown support tool.' };
    }
    trace.push({ tool: name, arguments: args, result });
    return result;
  }

  let output;
  if (body.engine === 'demo') {
    output = demoAnswer(body.message, account, store, tool, links);
  } else {
    try {
      output = await geminiAnswer(gemini, account.name, recentTranscript(body.history), body.message, tool);
    } catch (error) {
      if (!savedAction) throw error;
      output = 'Your support request was saved. Open the linked record for details.';
    }
  }
  const citations = [...new Set(trace.flatMap(({ tool, result }) =>
    tool === 'search_help_center' ? result.articles.map(article => article.id) : []
  ))];
  return {
    output, state: store.state(account.id), trace, citations, engine: body.engine,
    links: [...new Map(links.map(link => [link.type + link.id, link])).values()]
  };
}
