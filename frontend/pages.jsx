import { useState } from 'react';
import { articlePath, Badge, DataRow, formatDay, formatTimestamp, Heading, Link, money, orderPath,
  Panel, ProductPhoto, productPath, refundPath, sections, ticketPath, Timeline } from './ui.jsx';

function OrderItem({ order, product }) {
  return <div className="purchase-item">
    <ProductPhoto product={product} />
    <div>
      <h2>{order.product}</h2>
      <p className="muted">Model {product.model}</p>
      <Link to={productPath(product.id)}>Product support guide</Link>
    </div>
  </div>;
}

function OrderActions({ order, refund, detail = false, busy, openReturn, ask }) {
  return <div className="flow-actions">
    {!detail && <Link to={orderPath(order.id)} className="outline">View order details</Link>}
    {order.status === 'In transit' && <Link to={orderPath(order.id) + '#shipment'} className="primary">Track shipment</Link>}
    {refund && <Link to={refundPath(refund.id)} className="primary">Track return</Link>}
    {order.refundable && !refund && <button type="button" className="primary" disabled={busy} onClick={() => openReturn(order)}>Start a return</button>}
    {detail && <button type="button" className="outline" disabled={busy} onClick={() => ask('Track order ' + order.id)}>Ask about this order</button>}
  </div>;
}

function Orders({ data, findProduct, ...actions }) {
  return <div className="card-list">
    {!data.orders.length && <p className="empty">No orders yet.</p>}
    {data.orders.map(order => <article key={order.id} className="detail-panel order-list-card">
      <div className="card-heading">
        <span className="record-id">{order.id} · Placed {order.date}</span>
        <Badge status={order.status} />
      </div>
      <div className="purchase-row">
        <OrderItem order={order} product={findProduct(order.productId)} />
        <div className="order-amount">
          <strong>{money(order.total)}</strong>
          <span className="muted">{order.status === 'Delivered' ? 'Delivered ' : 'Expected '}{formatDay(order.deliveryDate)}</span>
        </div>
      </div>
      <OrderActions order={order} refund={data.refunds.find(item => item.orderId === order.id)} {...actions} />
    </article>)}
  </div>;
}

function Order({ order, data, findProduct, ...actions }) {
  const refund = data.refunds.find(item => item.orderId === order.id);
  const { quantity, unitPrice, shipping, tax, payment } = order.receipt;
  return <>
    <Heading title={'Order ' + order.id} intro={'Placed ' + order.date} />
    <section className="detail-panel order-overview">
      <div className="purchase-row">
        <OrderItem order={order} product={findProduct(order.productId)} />
        <div className="order-amount">
          <Badge status={order.status} />
          <strong>{formatDay(order.deliveryDate)}</strong>
          <span className="muted">{order.status === 'Delivered' ? 'Delivery date' : 'Estimated delivery'}</span>
        </div>
      </div>
      <OrderActions order={order} refund={refund} detail {...actions} />
      {order.status === 'Delivered' && !order.refundable && !refund && <p className="muted">
        The 30-day return window for this order has closed. <Link to="/help/warranty">Check warranty coverage</Link>
      </p>}
    </section>
    <div className="detail-grid">
      <Panel title="Shipment tracking" id="shipment" tabIndex={-1}>
        <p className="tracking-number">{order.tracking ? 'Tracking number ' + order.tracking : 'Tracking will appear after the order ships.'}</p>
        <Timeline steps={order.shipment} current={order.shipment.findLastIndex(step => step.at)} />
      </Panel>
      <Panel title="Receipt">
        <dl className="data-rows with-total">
          <DataRow label={quantity + ' × ' + order.product}>{money(unitPrice)}</DataRow>
          <DataRow label="Subtotal">{money(quantity * unitPrice)}</DataRow>
          <DataRow label="Standard shipping">{shipping ? money(shipping) : 'Free'}</DataRow>
          <DataRow label="Sales tax">{money(tax)}</DataRow>
          <DataRow label="Order total">{money(order.total)}</DataRow>
        </dl>
        <p className="muted">Paid with {payment}</p>
      </Panel>
    </div>
  </>;
}

function PreviewNotice({ data, previewDate }) {
  return previewDate !== data.demoDate && <p className="info-banner">Previewing return progress as of {formatDay(previewDate)}.</p>;
}

function Returns({ data, findProduct, previewDate, openReturn, busy }) {
  const current = data.returnSchedule.steps.findLastIndex(step => step.date <= previewDate);
  const eligible = data.orders.filter(order => order.refundable && !data.refunds.some(refund => refund.orderId === order.id));
  return <>
    <PreviewNotice data={data} previewDate={previewDate} />
    <div className="card-list">
      {!data.refunds.length && <p className="empty">No return requests yet.</p>}
      {data.refunds.map(refund => {
        const order = data.orders.find(item => item.id === refund.orderId);
        return <article key={refund.id} className="detail-panel">
          <div className="card-heading"><span className="record-id">Confirmation {refund.id}</span><Badge status={data.returnSchedule.steps[current].label} /></div>
          <OrderItem order={order} product={findProduct(order.productId)} />
          <p className="muted">Refund of {money(refund.amount)}</p>
          <Link to={refundPath(refund.id)} className="outline">View return details</Link>
        </article>;
      })}
      {eligible.length > 0 && <Panel title="Eligible items">
        {eligible.map(order => <div key={order.id} className="purchase-row eligible-order">
          <OrderItem order={order} product={findProduct(order.productId)} />
          <button type="button" className="primary" disabled={busy} onClick={() => openReturn(order)}>Start a return</button>
        </div>)}
      </Panel>}
    </div>
    <Link to="/help/returns">Read the returns policy</Link>
  </>;
}

function ReturnDetail({ refund, data, findProduct, previewDate }) {
  const order = data.orders.find(item => item.id === refund.orderId);
  const { steps, firstRefundDate, lastRefundDate } = data.returnSchedule;
  const current = steps.findLastIndex(step => step.date <= previewDate);
  const complete = current === steps.length - 1;
  return <>
    <Heading title={'Return ' + refund.id} intro={'Requested ' + formatDay(refund.requestedOn)} />
    <PreviewNotice data={data} previewDate={previewDate} />
    <div className="detail-grid">
      <Panel title="Return progress"><Badge status={steps[current].label} /><Timeline steps={steps} current={current} /></Panel>
      <Panel title="Refund summary">
        <OrderItem order={order} product={findProduct(order.productId)} />
        <dl className="data-rows">
          <DataRow label="Return reason">{refund.reason}</DataRow>
          <DataRow label={complete ? 'Refund amount' : 'Estimated refund'}>{money(refund.amount)}</DataRow>
          <DataRow label="Refund method">{order.receipt.payment}</DataRow>
          <DataRow label={complete ? 'Refund issued' : 'Expected refund'}>
            {formatDay(firstRefundDate)}{!complete && ' – ' + formatDay(lastRefundDate)}
          </DataRow>
        </dl>
        {!complete && <p className="muted">Allow 5–7 business days after inspection for your refund.</p>}
        <Link to={orderPath(order.id)} className="outline">View order {order.id}</Link>
      </Panel>
    </div>
  </>;
}

function Products({ data }) {
  return <div className="product-grid">
    {data.products.map(product => <article key={product.id} className="product-card">
      <ProductPhoto product={product} />
      <p className="record-id">{product.category} · Model {product.model}</p>
      <h2>{product.name}</h2>
      <p className="muted">{product.description}</p>
      <Link to={productPath(product.id)} className="outline">View support guide</Link>
    </article>)}
  </div>;
}

function Product({ product, ask, busy }) {
  return <>
    <Heading title={product.name} intro={product.category + ' · Model ' + product.model} />
    <section className="detail-panel product-overview">
      <ProductPhoto product={product} describe />
      <div>
        <h2>Product specifications</h2>
        <p className="muted">{product.description}</p>
        <ul className="feature-list">{product.specs.split(' · ').map(spec => <li key={spec}>{spec}</li>)}</ul>
        <button type="button" className="outline" disabled={busy} onClick={() => ask('Tell me about the ' + product.name)}>Ask HelpDesk AI</button>
      </div>
    </section>
    <div className="detail-grid">
      <Panel title="Troubleshooting">
        {product.guides.map(guide => <details key={guide.title} className="guide">
          <summary>{guide.title}</summary>
          <ol>{guide.steps.map(step => <li key={step}>{step}</li>)}</ol>
        </details>)}
      </Panel>
      <Panel title="Warranty coverage">
        <p className="muted">{product.warranty}</p>
        <Link to="/help/warranty">Read the warranty policy</Link>
      </Panel>
    </div>
  </>;
}

function Help({ data }) {
  const [query, setQuery] = useState('');
  const terms = query.toLowerCase().trim().split(/\s+/);
  const results = data.articles.filter(article => {
    const text = [article.title, article.summary, ...article.keywords,
      ...article.sections.flatMap(section => [section.title, section.text])].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
  return <>
    <input className="article-search" type="search" aria-label="Search help articles"
      placeholder="Search returns, shipping, warranty…" value={query} onChange={event => setQuery(event.target.value)} />
    <div className="article-list">
      {!results.length && <p className="empty">No matching articles. Try a different search.</p>}
      {results.map(article => <article key={article.id} className="detail-panel article-card">
        <h2><Link to={articlePath(article.id)} className="article-title">{article.title}</Link></h2>
        <p className="muted">{article.summary}</p>
      </article>)}
    </div>
  </>;
}

function Article({ article, ask, busy }) {
  return <>
    <Heading title={article.title} intro={article.summary} />
    <article className="detail-panel policy-article">
      {article.sections.map(section => <section key={section.title}><h2>{section.title}</h2><p>{section.text}</p></section>)}
      <div className="flow-actions">
        {article.action && <Link to={article.action.path} className="primary">{article.action.label}</Link>}
        <button type="button" className="outline" disabled={busy}
          onClick={() => ask('What is the ' + article.topic.toLowerCase() + ' policy?')}>Ask HelpDesk AI about this policy</button>
      </div>
    </article>
  </>;
}

function Tickets({ data, openTicket, busy }) {
  return <>
    <button type="button" className="primary" disabled={busy} onClick={() => openTicket(false)}>Create ticket</button>
    <div className="card-list">
      {!data.tickets.length && <p className="empty">No support tickets yet.</p>}
      {data.tickets.slice().reverse().map(ticket => <article key={ticket.id} className="detail-panel ticket-card">
        <div className="card-heading"><span className="record-id">{ticket.id} · {ticket.date}</span><Badge status={ticket.status} /></div>
        <h2><Link to={ticketPath(ticket.id)} className="article-title">{ticket.subject}</Link></h2>
        <p className="muted ticket-excerpt">{ticket.details}</p>
      </article>)}
    </div>
  </>;
}

function Ticket({ ticket, reply, busy }) {
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setError('');
    try {
      await reply(ticket.id, new FormData(form).get('reply'));
      form.reset();
    } catch (failure) {
      setError(failure.message);
    }
  }
  return <>
    <Heading title={ticket.subject} intro={'Case ' + ticket.id + ' · Opened ' + formatTimestamp(ticket.createdAt)} />
    <div className="detail-grid ticket-grid">
      <Panel title="Conversation">
        <Badge status={ticket.status} />
        {ticket.messages.map((message, index) => <article key={index} className={'ticket-message ' + message.role}>
          <div className="ticket-message-header">
            <strong>{message.role === 'support' ? (message.name || 'TechZone support') : 'You'}</strong>
            <time dateTime={message.at}>{formatTimestamp(message.at)}</time>
          </div>
          <p className="thread-body">{message.body}</p>
        </article>)}
        <form className="ticket-reply" onSubmit={submit}>
          <label htmlFor="ticketReply">Your reply</label>
          <textarea id="ticketReply" name="reply" rows={4} maxLength={2000} required />
          <p className="form-error" role="alert">{error}</p>
          <button className="primary" type="submit" disabled={busy}>Send reply</button>
        </form>
      </Panel>
      {ticket.transcript.length > 0 && <Panel title="Attached chat" className="transcript-panel">
        {ticket.transcript.map((entry, index) => <div key={index} className="transcript-message">
          <strong>{entry.role === 'user' ? 'You' : 'HelpDesk AI'}</strong>
          <p className="thread-body">{entry.content}</p>
        </div>)}
      </Panel>}
    </div>
  </>;
}

const pages = {
  orders: { List: Orders, Detail: Order, records: 'orders', prop: 'order', label: 'Order' },
  refunds: { List: Returns, Detail: ReturnDetail, records: 'refunds', prop: 'refund', label: 'Return' },
  products: { List: Products, Detail: Product, records: 'products', prop: 'product', label: 'Product' },
  policies: { List: Help, Detail: Article, records: 'articles', prop: 'article', label: 'Article' },
  tickets: { List: Tickets, Detail: Ticket, records: 'tickets', prop: 'ticket', label: 'Ticket' }
};

export function CustomerPage({ name, id, data, ...actions }) {
  const section = sections[name];
  const { List, Detail, records, prop, label } = pages[name];
  const findProduct = productId => data.products.find(product => product.id === productId);
  if (!id) {
    return <section id="pageView">
      <Heading title={section.title || section.label} intro={section.intro} />
      <List data={data} findProduct={findProduct} {...actions} />
    </section>;
  }
  const record = data[records].find(item => item.id === id);
  return <section id="pageView">
    <Link to={section.path} className="back-link">← {section.label}</Link>
    {record ? <Detail key={id} data={data} findProduct={findProduct} {...actions} {...{ [prop]: record }} />
      : <Heading title={label + ' unavailable'} intro={'Choose a record from ' + section.label + ' to continue.'} />}
  </section>;
}
