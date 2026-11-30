import { useEffect, useRef, useState } from 'react';
import { articlePath, Brand, Link, orderPath, ProductPhoto, productPath, refundPath, sections, ticketPath } from './ui.jsx';

const initials = name => name.split(' ').map(part => part[0]).slice(0, 2).join('');

export function Login({ signIn, loading, loadError, refresh }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await signIn(fields.get('email'), fields.get('password'));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }
  return <div className="sign-in-page">
    <header className="sign-in-header"><Brand /></header>
    <main className="sign-in-main">
      <section className="detail-panel sign-in-panel">
        <div className="agent-icon" aria-hidden="true">✧</div>
        <h1>Sign in to TechZone</h1>
        <p className="page-intro">Access your orders, returns, and support tickets.</p>
        {loading ? <p className="muted" role="status">Checking your session…</p> : <form onSubmit={submit}>
          <label htmlFor="loginEmail">Email address</label>
          <input id="loginEmail" name="email" type="email" autoComplete="username" maxLength={254} required />
          <label htmlFor="loginPassword">Password</label>
          <input id="loginPassword" name="password" type="password" autoComplete="current-password" maxLength={128} required />
          <p className="form-error" role="alert">{error || loadError}</p>
          <button type="submit" className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          {loadError && <button type="button" className="outline" onClick={refresh}>Retry connection</button>}
        </form>}
      </section>
    </main>
  </div>;
}

export function Frame({ data, section, busy, notice, openSettings, signOut, children, context }) {
  const avatar = initials(data.customer.name);
  return <div className="app">
    <aside className="sidebar">
      <Brand />
      <div className="support-label">CUSTOMER SUPPORT</div>
      <div className="nav-label">YOUR WORKSPACE</div>
      <nav className="nav" aria-label="Support navigation">
        {Object.entries(sections).map(([name, item]) => <Link key={name} to={item.path}
          className={section === name ? 'active' : ''} aria-current={section === name ? 'page' : undefined}>
          <span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.nav || item.label}
          {name === 'tickets' && <span className="count" aria-label={data.tickets.length + ' tickets'}>{data.tickets.length}</span>}
        </Link>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="need-help">
          <strong>A little human help?</strong>
          <p>Our team is here when you need a hand.</p>
          <Link to="/tickets" className="support-link">Contact support ↗</Link>
        </div>
        <div className="account"><span className="avatar">{avatar}</span><div><strong>{data.customer.name}</strong><small>Personal account</small></div></div>
      </div>
      <button type="button" className="settings-button" disabled={busy} onClick={openSettings}>⚙ Demo settings</button>
    </aside>
    <div className="main">
      <header className="topbar">
        <div className="breadcrumb">HelpDesk <span> / </span><strong>{sections[section].label}</strong></div>
        <div className="top-right">
          <span className="signed-in-name">{data.customer.name}</span>
          <span className="support-status">Here to help</span>
          <span className="avatar" aria-hidden="true">{avatar}</span>
          <button className="outline sign-out" type="button" disabled={busy} onClick={signOut}>Sign out</button>
        </div>
      </header>
      {notice && <p className="info-banner session-notice" role="status">{notice}</p>}
      <div className="body-grid">
        <main>{children}</main>
        {context}
      </div>
    </div>
  </div>;
}

const chatLinkTypes = {
  order: { records: 'orders', path: orderPath, label: record => 'View order ' + record.id },
  return: { records: 'refunds', path: refundPath, label: record => 'Track return ' + record.id },
  ticket: { records: 'tickets', path: ticketPath, label: record => 'View ticket ' + record.id },
  product: { records: 'products', path: productPath, label: record => 'Open ' + record.name + ' guide' }
};

function ChatReferences({ message, data }) {
  const links = (message.links ?? []).flatMap(({ type, id }) => {
    const link = chatLinkTypes[type];
    const record = link && data[link.records].find(item => item.id === id);
    return record ? [{ key: type + id, path: link.path(id), label: link.label(record) }] : [];
  });
  const articles = (message.citations ?? []).map(id => data.articles.find(article => article.id === id)).filter(Boolean);
  return <>
    {links.length > 0 && <div className="chat-links">
      {links.map(link => <Link className="outline" to={link.path} key={link.key}>{link.label}</Link>)}
    </div>}
    {articles.length > 0 && <div className="chat-sources">
      <strong>Help center sources</strong>
      <ul>{articles.map(article => <li key={article.id}><Link to={articlePath(article.id)}>{article.title}</Link></li>)}</ul>
    </div>}
  </>;
}

export function Chat({ data, messages, engine, hidden, busy, ask, newChat, openTicket }) {
  const [draft, setDraft] = useState('');
  const conversation = useRef(null);
  useEffect(() => {
    if (!hidden) conversation.current.scrollTop = conversation.current.scrollHeight;
  }, [messages, hidden]);
  function submit() {
    if (busy || !draft.trim()) return;
    ask(draft.trim());
    setDraft('');
  }
  const firstName = data.customer.name.split(' ')[0];
  const questions = [
    [data.orders[0] ? 'Where is order ' + data.orders[0].id + '?' : 'Show my orders', 'Where’s my order?', '▱'],
    ['What is the return and refund policy?', 'Returns & refunds', '↶'],
    ['Tell me about ' + (data.orders[0]?.product || data.products[0].name), 'Product questions', '♧'],
    ['How do I submit a support ticket?', 'Something else', '◌']
  ];
  return <section id="chatView" className="chat-section" hidden={hidden}>
    <div className="chat-titlebar">
      <div><div className="eyebrow">A LITTLE HELP, RIGHT HERE</div><h1 tabIndex={-1}>Your support, simplified.</h1></div>
      <div className="chat-actions">
        <button type="button" className="new-chat" disabled={busy} onClick={() => { newChat(); setDraft(''); }}>+ New chat</button>
        <button type="button" className="outline" disabled={busy} onClick={() => openTicket(true)}>Contact support</button>
      </div>
    </div>
    <div className="chat-window">
      <div className="agent-bar">
        <span className="agent-icon" aria-hidden="true">✧</span>
        <div><strong>HelpDesk AI</strong><small>{engine === 'live' ? 'Gemini support assistant' : 'Demo support assistant'}</small></div>
        <span className="available">● Available</span>
      </div>
      <div className="conversation" ref={conversation}>
        {!messages.length && <div className="welcome">
          <div className="welcome-orb"><svg width="31" height="31" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true"><path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z" /></svg></div>
          <h2>Hey {firstName}, how can I help?</h2>
          <p>From tracking your latest order to finding the right answer, I’m here to make things easier.</p>
          <div className="suggestions">
            {questions.map(([question, label, icon]) => <button type="button" key={label} disabled={busy} onClick={() => ask(question)}><span aria-hidden="true">{icon}</span>{label}</button>)}
          </div>
          <div className="welcome-foot">A good place to start. Or just ask me anything.</div>
        </div>}
        <div aria-live="polite" role="log" aria-label="Support conversation">
          {messages.map((message, index) => <div key={index} className={'message ' + message.role}>
            <div className="message-avatar" aria-hidden="true">{message.role === 'user' ? initials(data.customer.name) : '✧'}</div>
            <div className="message-content">
              <div className="message-label">{message.role === 'user' ? 'You' : 'HelpDesk AI'}</div>
              <div className="message-text">{message.content}</div>
              <ChatReferences message={message} data={data} />
            </div>
          </div>)}
        </div>
      </div>
      <div className="composer-wrap">
        <form className="composer" onSubmit={event => { event.preventDefault(); submit(); }}>
          <textarea maxLength={4000} placeholder="Ask a question or describe what you need." aria-label="Message HelpDesk AI"
            rows={1} value={draft} onChange={event => setDraft(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }} />
          <button type="submit" aria-label="Send message" disabled={busy || !draft.trim()}>↑</button>
        </form>
        <div className="composer-note"><span>✧ Powered by HelpDesk AI</span><span>Enter to send · Shift + Enter for a new line</span></div>
      </div>
    </div>
    <p className="disclaimer">TechZone is a fictional company. Orders, refunds, and support requests are simulated.</p>
  </section>;
}

export function ChatContext({ data, ask, busy, hidden }) {
  return <aside id="context" className="context" hidden={hidden}>
    <div className="context-title">Your recent orders <Link to="/orders" className="context-action">View all →</Link></div>
    <div className="context-card">
      {data.orders.slice(0, 2).map(order => <Link key={order.id} to={orderPath(order.id)} className="recent-order">
        <ProductPhoto product={data.products.find(product => product.id === order.productId)} />
        <div><strong>{order.product}</strong><span>{order.id}</span><small className={order.status === 'In transit' ? 'transit' : ''}>{order.status}</small></div>
      </Link>)}
      {!data.orders.length && <p className="empty">No recent orders.</p>}
    </div>
    <div className="context-title">Good to know</div>
    <div className="context-card">
      {[
        ['Our 30-day return policy', 'What is the return policy?'],
        ['Shipping & delivery', 'What is the shipping policy?'],
        ['Warranty coverage', 'What is the warranty policy?']
      ].map(([label, prompt]) => <button key={label} type="button" className="quick-link" disabled={busy} onClick={() => ask(prompt)}>{label}<span aria-hidden="true">↗</span></button>)}
    </div>
    <div className="care-card">
      <span className="care-icon" aria-hidden="true">♡</span>
      <h3>Real people. Ready to help.</h3>
      <p>Some things need a personal touch.<br />Our support team has you covered.</p>
      <Link to="/tickets" className="care-link">Get in touch →</Link>
    </div>
    <div className="context-footer">Support hours<br />Monday–Friday · 9am–6pm ET</div>
  </aside>;
}
