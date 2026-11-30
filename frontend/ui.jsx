import { createContext, useContext } from 'react';

export const Navigation = createContext(null);
export const sections = {
  chat: { path: '/', label: 'Support assistant', nav: 'AI assistant', icon: '◌' },
  orders: { path: '/orders', label: 'My orders', title: 'Your orders', intro: 'Track shipments, find receipts, and get help with a purchase.', icon: '▱' },
  refunds: { path: '/returns', label: 'Returns & refunds', intro: 'Start a return for an eligible item or follow an existing request.', icon: '↶' },
  products: { path: '/products', label: 'Product guide', intro: 'Find setup instructions, troubleshooting steps, and warranty coverage by model.', icon: '▦' },
  policies: { path: '/help', label: 'Help center', intro: 'Find TechZone policies and answers to common questions.', icon: '▤' },
  tickets: { path: '/tickets', label: 'My tickets', title: 'Your support tickets', intro: 'Read updates from the support team or open a new case.', icon: '▧' }
};

export const orderPath = id => '/orders/' + id;
export const refundPath = id => '/returns/' + id;
export const ticketPath = id => '/tickets/' + id;
export const productPath = id => '/products/' + id;
export const articlePath = id => '/help/' + id;

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const dayFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const timestampFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  timeZone: 'America/New_York', timeZoneName: 'short'
});
export const money = value => currency.format(value);
export const formatDay = day => dayFormat.format(new Date(day));
export const formatTimestamp = value => timestampFormat.format(new Date(value));

export function Link({ to, className = 'inline-link', children, ...props }) {
  const navigate = useContext(Navigation);
  return <a href={to} className={className} {...props} onClick={event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to);
  }}>{children}</a>;
}

export function Brand() {
  return <div className="brand"><span className="brandmark" aria-hidden="true">ϟ</span>Tech<span>Zone</span></div>;
}

export function ProductPhoto({ product, describe = false }) {
  return <div className={'product-visual ' + product.color}>
    <div className={'product-photo photo-' + product.id}
      {...(describe ? { role: 'img', 'aria-label': product.photoAlt } : { 'aria-hidden': true })} />
  </div>;
}

export function Heading({ title, intro }) {
  return <header className="page-heading">
    <h1 tabIndex={-1}>{title}</h1>
    {intro && <p className="page-intro">{intro}</p>}
  </header>;
}

export function Panel({ title, className = '', children, ...props }) {
  return <section className={'detail-panel ' + className} {...props}>
    <h2>{title}</h2>
    {children}
  </section>;
}

export function Badge({ status }) {
  const tone = ['In transit', 'Open', 'Requested', 'Awaiting support'].includes(status) ? ' blue'
    : ['Processing', 'Waiting for your response', 'Inspection'].includes(status) ? ' amber' : '';
  return <span className={'status-pill' + tone}>{status}</span>;
}

export function Timeline({ steps, current }) {
  return <ol className="status-timeline">
    {steps.map((step, index) => <li key={step.label}
      className={index > current ? 'upcoming' : index === current ? 'current' : 'complete'}
      aria-current={index === current ? 'step' : undefined}>
      <strong>{step.label}</strong>
      <time className="timeline-date" dateTime={step.at || step.date}>
        {step.at ? formatTimestamp(step.at) : formatDay(step.date)}
      </time>
      <p>{step.detail}</p>
    </li>)}
  </ol>;
}

export function DataRow({ label, children }) {
  return <><dt>{label}</dt><dd>{children}</dd></>;
}
