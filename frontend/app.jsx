import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ReturnDialog, Settings, TicketDialog } from './dialogs.jsx';
import { CustomerPage } from './pages.jsx';
import { Chat, ChatContext, Frame, Login } from './shell.jsx';
import { Navigation, refundPath, sections, ticketPath } from './ui.jsx';
import './site.css';

async function api(path, body, customerId) {
  const response = await fetch(path, body === undefined ? {} : {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(customerId ? { 'X-TechZone-Account': customerId } : {})
    },
    body: JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
  return data;
}

const currentLocation = () => window.location.pathname + window.location.hash;

function encodeChatFile({ file, mimeType }) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ mimeType, data: reader.result.split(',', 2)[1] });
    reader.onerror = reader.onabort = () => reject(new Error(`Couldn’t read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

function Portal({ data, updateSupport, signOut, refreshSession }) {
  const [location, setLocation] = useState(currentLocation);
  const [engine, setEngine] = useState(data.live ? 'live' : 'demo');
  const [previewDate, setPreviewDate] = useState(data.demoDate);
  const [messages, setMessages] = useState([]);
  const [trace, setTrace] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState(null);
  const running = useRef(false);
  const history = useRef([]);

  const [path, fragment] = location.split('#');
  const [, part, rawId = ''] = path.split('/');
  const name = Object.keys(sections).find(key => sections[key].path === '/' + (part || '')) ?? 'chat';
  const id = ['orders', 'refunds', 'tickets'].includes(name) ? rawId.toUpperCase() : rawId.toLowerCase();
  const navigate = useCallback(to => {
    if (currentLocation() === to) return;
    window.history.pushState(null, '', to);
    setLocation(to);
  }, []);

  useEffect(() => {
    const onPopState = () => setLocation(currentLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.title = sections[name].label + ' · TechZone';
    const target = fragment === 'shipment' && document.getElementById('shipment');
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
      document.querySelector('main section:not([hidden]) h1')?.focus({ preventScroll: true });
    }
  }, [name, id, fragment]);

  async function run(work) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setNotice('');
    try {
      return await work();
    } catch (error) {
      if (error.status === 401) await refreshSession();
      throw error;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  function clearChat() {
    history.current = [];
    setMessages([]);
    setTrace([]);
  }

  async function ask(text, files = []) {
    if (running.current || (!text.trim() && !files.length)) return false;
    navigate('/');
    const user = { role: 'user', content: text };
    const displayUser = { ...user, files: files.map(({ file }) => file.name) };
    setMessages(current => [...current, displayUser, { role: 'assistant', content: 'Looking into that for you.' }]);
    try {
      const response = await run(async () => {
        const attachments = files.length ? await Promise.all(files.map(encodeChatFile)) : undefined;
        return api('/api/chat', { message: text, history: history.current, engine, attachments }, data.customer.id);
      });
      updateSupport(data.customer.id, response.state);
      if (!files.length) {
        history.current = [...history.current, user, { role: 'assistant', content: response.output }].slice(-12);
      }
      setMessages(current => [...current.slice(0, -1),
        { role: 'assistant', content: response.output, links: response.links, citations: response.citations }]);
      setTrace(response.trace);
      return true;
    } catch (error) {
      setMessages(current => [...current.slice(0, -1), { role: 'assistant', content: error.message }]);
      return false;
    }
  }

  async function customerAction(action, fields) {
    const response = await run(() => api('/api/customer', { action, ...fields }, data.customer.id));
    if (!response) return;
    updateSupport(data.customer.id, response.state);
    return response.record;
  }

  async function submitReturn(orderId, reason) {
    const record = await customerAction('request_return', { orderId, reason });
    if (record) {
      setDialog(null);
      navigate(refundPath(record.id));
    }
  }

  async function submitTicket(subject, details, transcript) {
    const record = await customerAction('create_ticket', { subject, details, transcript });
    if (record) {
      setDialog(null);
      navigate(ticketPath(record.id));
    }
  }

  async function logout() {
    try {
      await run(async () => {
        await api('/api/logout', {}, data.customer.id);
        signOut();
      });
    } catch (error) {
      setNotice(error.message);
    }
  }

  function downloadTrace() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({
      history: history.current, trace, state: { tickets: data.tickets, refunds: data.refunds }
    }, null, 2)], { type: 'application/json' }));
    const download = document.createElement('a');
    download.href = url;
    download.download = 'techzone-session.json';
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const openTicket = attach => setDialog({ kind: 'ticket', transcript: attach ? history.current : [] });
  const close = () => setDialog(null);
  return <Navigation.Provider value={navigate}>
    <Frame data={data} section={name} busy={busy} notice={notice} signOut={logout}
      openSettings={() => setDialog({ kind: 'settings' })}
      context={<ChatContext data={data} hidden={name !== 'chat'} ask={ask} busy={busy} />}>
      <Chat key={engine} data={data} engine={engine} messages={messages} hidden={name !== 'chat'}
        ask={ask} newChat={clearChat} openTicket={openTicket} busy={busy} />
      {name !== 'chat' && <CustomerPage name={name} id={id} data={data} previewDate={previewDate}
        busy={busy} ask={ask} openTicket={openTicket} openReturn={order => setDialog({ kind: 'return', order })}
        reply={(ticketId, reply) => customerAction('reply_ticket', { ticketId, reply })} />}
    </Frame>
    {dialog?.kind === 'settings' && <Settings data={data} engine={engine} previewDate={previewDate} trace={trace}
      close={close} download={downloadTrace} apply={(nextEngine, date) => {
        if (nextEngine !== engine && !running.current) {
          clearChat();
          setEngine(nextEngine);
        }
        setPreviewDate(date);
        close();
      }} />}
    {dialog?.kind === 'return' && <ReturnDialog order={dialog.order} reasons={data.refundReasons}
      close={close} submitReturn={submitReturn} busy={busy} />}
    {dialog?.kind === 'ticket' && <TicketDialog transcript={dialog.transcript} close={close}
      submitTicket={submitTicket} busy={busy} />}
  </Navigation.Provider>;
}

function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const revision = useRef(0);
  const channel = useRef(null);

  const refresh = useCallback(async () => {
    const request = ++revision.current;
    try {
      const snapshot = await api('/api/bootstrap');
      if (request !== revision.current) return;
      setData(snapshot);
      setLoadError('');
    } catch (error) {
      if (request !== revision.current) return;
      setData(null);
      setLoadError(error.status === 401 ? '' : 'TechZone could not load your session.');
    } finally {
      if (request === revision.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    if (typeof BroadcastChannel === 'undefined') return;
    const sessions = new BroadcastChannel('techzone-session');
    channel.current = sessions;
    sessions.onmessage = refresh;
    return () => {
      sessions.close();
      channel.current = null;
    };
  }, [refresh]);

  async function signIn(email, password) {
    const snapshot = await api('/api/login', { email, password });
    revision.current++;
    if (window.location.pathname === '/login') window.history.replaceState(null, '', '/');
    setLoadError('');
    setData(snapshot);
    channel.current?.postMessage('signed-in');
  }

  function signOut() {
    revision.current++;
    window.history.replaceState(null, '', '/login');
    setData(null);
    channel.current?.postMessage('signed-out');
  }

  function updateSupport(id, state) {
    setData(current => current?.customer.id === id ? { ...current, ...state } : current);
  }

  return data ? <Portal key={data.customer.id} data={data} updateSupport={updateSupport} signOut={signOut} refreshSession={refresh} />
    : <Login signIn={signIn} loading={loading} loadError={loadError} refresh={refresh} />;
}

createRoot(document.getElementById('root')).render(<App />);
