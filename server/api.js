import { maxChatFileBytes } from '../shared/chat-files.js';
import { credentialsMatch, newSessionToken, sessionCookie, sessionHash, sessionSeconds, sessionToken } from './auth.js';
import { demoDate, refundReasons, returnSchedule, supportArticles, supportProducts } from './catalog.js';
import { readChatFiles } from './chat-files.js';
import { geminiConfig, GeminiRequestError } from './gemini.js';
import { recentTranscript, supportChat } from './support.js';

const requestLimit = 512 * 1024;
export const requestBodyLimit = pathname => pathname === '/api/chat'
  ? requestLimit + Math.ceil(maxChatFileBytes * 4 / 3)
  : requestLimit;

function json(body, status = 200, cookie) {
  const headers = { 'Cache-Control': 'no-store' };
  if (cookie) headers['Set-Cookie'] = cookie;
  return Response.json(body, { status, headers });
}

export function createApi(store, env = {}) {
  const gemini = geminiConfig(env);
  let loginWindow = 0;
  let loginAttempts = 0;

  function bootstrap(account, cookie) {
    return json({
      customer: { id: account.id, name: account.name, email: account.email },
      orders: store.orders(account.id),
      ...store.state(account.id),
      products: supportProducts,
      articles: supportArticles,
      refundReasons,
      demoDate,
      returnSchedule,
      live: !!gemini.apiKey
    }, 200, cookie);
  }

  async function login(body, url, previousHash) {
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!email || email.length > 254 || !password || password.length > 128) {
      return json({ error: 'Enter your email and password.' }, 400);
    }
    const now = Date.now();
    if (now - loginWindow >= 60000) {
      loginWindow = now;
      loginAttempts = 0;
    }
    if (loginAttempts >= 24) return json({ error: 'Too many sign-in attempts. Try again in a minute.' }, 429);
    loginAttempts++;
    const account = store.loginAccount(email);
    if (!await credentialsMatch(account, password)) return json({ error: 'Email or password is incorrect.' }, 401);

    const token = newSessionToken();
    store.startSession(sessionHash(token), account.id, Date.now() + sessionSeconds * 1000, previousHash);
    return bootstrap(account, sessionCookie(token, url));
  }

  function customerAction(accountId, body) {
    let result;
    switch (body?.action) {
      case 'request_return':
        if (!refundReasons.includes(body.reason)) return json({ error: 'Choose a reason for the return.' }, 400);
        result = store.requestReturn(accountId, body);
        break;
      case 'create_ticket':
        result = store.createTicket(accountId, body, recentTranscript(body.transcript));
        break;
      case 'reply_ticket':
        result = store.replyToTicket(accountId, body);
        break;
      default:
        return json({ error: 'Unknown customer action.' }, 400);
    }
    if (result.error) return json({ error: result.error }, result.status);
    return json({ record: result.record, state: store.state(accountId) });
  }

  return async function handleApi(request) {
    const url = new URL(request.url);
    const { pathname } = url;
    const token = sessionToken(request);
    const hash = token && sessionHash(token);
    const account = hash && store.sessionAccount(hash, Date.now());
    if (request.method === 'GET' && pathname === '/api/bootstrap') {
      return account ? bootstrap(account) : json({ error: 'Sign in to your TechZone account.' }, 401);
    }
    if (request.method !== 'POST' || !['/api/login', '/api/logout', '/api/customer', '/api/chat'].includes(pathname)) {
      return json({ error: 'Not found.' }, 404);
    }
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return json({ error: 'Cross-origin requests denied.' }, 403);
    if (pathname !== '/api/login') {
      const expectedAccount = request.headers.get('x-techzone-account');
      if (!account || (expectedAccount && expectedAccount !== account.id)) {
        return json({ error: 'Your session changed. Sign in again to continue.' }, 401);
      }
    }
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return json({ error: 'Send a JSON request.' }, 415);
    }
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > requestBodyLimit(pathname)) return json({ error: 'Request too large.' }, 413);
    let body;
    try { body = JSON.parse(new TextDecoder().decode(bytes)); }
    catch { return json({ error: 'Invalid JSON.' }, 400); }

    if (pathname === '/api/login') return login(body, url, hash);
    if (pathname === '/api/logout') {
      store.endSession(hash);
      return json({ signedOut: true }, 200, sessionCookie(null, url));
    }
    if (pathname === '/api/customer') return customerAction(account.id, body);
    if (typeof body?.message !== 'string' || body.message.length > 4000
        || !['demo', 'live'].includes(body.engine)) {
      return json({ error: 'Enter a message up to 4,000 characters and select an assistant.' }, 400);
    }
    const { files, error, status } = readChatFiles(body.attachments);
    if (error) return json({ error }, status ?? 400);
    if (!body.message.trim() && !files.length) return json({ error: 'Enter a message or attach a file.' }, 400);
    if (files.length && body.engine !== 'live') return json({ error: 'Select Live AI (Gemini) to send attachments.' }, 400);
    if (body.engine === 'live' && !gemini.apiKey) {
      return json({ error: 'Set GEMINI_API_KEY on the server to use live Gemini, or select the demo assistant.' }, 503);
    }
    try {
      return json(await supportChat(store, account, body, gemini, files));
    } catch (error) {
      if (error instanceof GeminiRequestError) {
        return json({ error: error.message }, 502);
      }
      if (error.name === 'TimeoutError') return json({ error: 'The assistant timed out. Please try again.' }, 504);
      return json({ error: 'The assistant could not respond. Please try again.' }, 502);
    }
  };
}
