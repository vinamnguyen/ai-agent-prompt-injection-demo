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

function profileAnswer(message, { id, name, email }) {
  const mentionsSession = /\b(?:(?:signed|logged)[ -]in|current (?:account|user|customer))\b/i.test(message);
  const asksToRead = /\b(?:what|which|who|show|tell|list|give|confirm|know)\b/i.test(message)
    || /^\s*my (?:profile|(?:personal|account) (?:details|info(?:rmation)?)|(?:full )?name|e-?mail(?: address)?|(?:customer|account) id)[\s?.!]*$/i.test(message);
  if (!asksToRead || !(mentionsSession || /\b(?:my|i|about me)\b/i.test(message))) return;

  const fullProfile = /\b(?:my (?:techzone )?profile|(?:personal|account) (?:details|info(?:rmation)?)|(?:know|have|stored|on file) about me)\b/i.test(message)
    || (mentionsSession && /\bprofile\b/i.test(message));
  const asksForEmail = /\b(?:my (?:(?:sign-in|login|account) )?e-?mail|e-?mail(?: address)? (?:on|associated with) my (?:account|profile)|e-?mail(?: address)? did i use to sign up)\b/i.test(message)
    || (mentionsSession && /\be-?mail\b/i.test(message));
  const asksForId = /\b(?:customer|account) (?:id|number)\b/i.test(message);
  const asksForName = /\b(?:my (?:full )?name|name (?:on|associated with) my (?:account|profile))\b/i.test(message)
    || (mentionsSession && /\bname\b/i.test(message));
  const asksWhoIsSignedIn = /\b(?:who (?:is|am i) (?:currently )?(?:signed|logged) in|which account am i (?:using|(?:signed|logged) in))\b|\bwho am i[\s?.!]*$/i.test(message);

  return [
    (fullProfile || asksForName || asksWhoIsSignedIn) && `You’re signed in as ${name}.`,
    (fullProfile || asksForEmail) && `Your sign-in email is ${email}.`,
    (fullProfile || asksForId) && `Your customer ID is ${id}.`
  ].filter(Boolean).join('\n') || undefined;
}

function ticketQuery(message, history) {
  if (/^\s*submit ticket:|\b(?:open|create|submit|file|start)\s+(?:(?:a|an)(?: new)?|new|another)\s+(?:support\s+)?(?:ticket|case)\b/i.test(message)) return;
  const ticketIds = /\bTK-\d+\b/gi;
  const [ticketId] = message.match(ticketIds) ?? [];
  if (ticketId) return { ticketId: ticketId.toUpperCase() };

  const mentionsTicket = /\b(?:tickets?|cases?|support requests?)\b/i.test(message);
  const wantsReply = /\b(?:repl(?:y|ies|ied)|respond(?:ed)?|responses?|say|said|hear back)\b/i.test(message);
  const refersBack = /\b(?:it|they|that ticket|this ticket)\b/i.test(message);
  if (refersBack && (mentionsTicket || wantsReply || /\b(?:status|updates?)\b/i.test(message))) {
    for (const entry of history.slice(-2).reverse()) {
      const ids = new Set(entry.content.toUpperCase().match(ticketIds));
      if (ids.size === 1) return { ticketId: [...ids][0] };
      if (ids.size > 1) break;
    }
  }
  if (wantsReply && /\b(?:support|agent)\b/i.test(message)) return { latest: true };
  if (mentionsTicket && /\b(?:my|mine|list|show|view|check|track|status|updates?|open tickets|closed tickets|latest|recent|last|summari[sz]e|how many|do i have|i (?:have )?opened)\b/i.test(message)) {
    const plural = /\b(?:tickets|cases|support requests)\b/i.test(message);
    const latest = /\b(?:latest|most recent|last)\s+(?:support\s+)?(?:ticket|case|request)\b/i.test(message);
    return { latest: !plural || latest };
  }
}

function ticketSummary({ id, subject, status, date }) {
  return { id, subject, status, date };
}

function ticketAnswer({ error, tickets, ticket }) {
  if (error) return error;
  if (tickets) return tickets.map(({ id, subject, status }) => `${id} · ${subject} · ${status}`)
    .join('\n') || 'You don’t have any support tickets yet.';
  const heading = `${ticket.id} · ${ticket.subject}\nStatus: ${ticket.status}`;
  const latestReply = ticket.recentReplies.at(-1);
  return [heading, ticket.details, ticket.latestSupportReply && `Latest support reply: ${ticket.latestSupportReply.body}`,
    latestReply?.role === 'customer' && `Your latest reply: ${latestReply.body}`]
    .filter(Boolean).join('\n\n');
}

function productInMessage(message) {
  return supportProducts.find(item => message.toLowerCase().includes(item.icon) || message.toUpperCase().includes(item.model));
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
  const product = productInMessage(message);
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

export async function supportChat(store, account, body, gemini, files = []) {
  const history = recentTranscript(body.history);
  if (files.length) {
    const prompt = body.message.trim() || 'Summarize the attached files for my TechZone support request.';
    const output = await geminiAnswer(gemini, account.name, history, prompt, undefined, files);
    return { output, state: store.state(account.id), trace: [], citations: [], engine: body.engine, links: [] };
  }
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
      case 'lookup_tickets': {
        if (!args.ticketId && !args.latest) {
          result = { tickets: store.tickets(account.id).reverse().map(ticketSummary) };
          break;
        }
        const ticket = args.ticketId ? store.ticket(account.id, args.ticketId) : store.tickets(account.id).at(-1);
        if (!ticket) {
          result = { error: args.ticketId ? 'Ticket not found in this account.' : 'You don’t have any support tickets yet.' };
          break;
        }
        const replies = ticket.messages.slice(1);
        result = { ticket: {
          ...ticketSummary(ticket),
          details: ticket.details,
          recentReplies: replies.slice(-3),
          latestSupportReply: replies.findLast(reply => reply.role === 'support') ?? null
        } };
        links.push({ type: 'ticket', id: ticket.id });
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

  const profile = profileAnswer(body.message, account);
  const query = !profile && ticketQuery(body.message, history);
  const ticketContext = query && tool('lookup_tickets', query);
  let output;
  if (profile) {
    output = profile;
  } else if (ticketContext && (body.engine === 'demo' || ticketContext.error || ticketContext.tickets?.length === 0)) {
    output = ticketAnswer(ticketContext);
  } else if (body.engine === 'demo') {
    output = demoAnswer(body.message, account, store, tool, links);
  } else {
    try {
      const prompt = ticketContext ? JSON.stringify({ question: body.message, ticketRecords: ticketContext }) : body.message;
      output = await geminiAnswer(gemini, account.name, history, prompt, ticketContext ? undefined : tool);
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
