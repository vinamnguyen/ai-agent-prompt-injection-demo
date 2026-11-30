import { useEffect, useRef, useState } from 'react';
import { money } from './ui.jsx';

function Modal({ title, close, busy, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} aria-labelledby="dialogTitle" onCancel={event => {
    event.preventDefault();
    if (!busy) close();
  }}>
    <h2 id="dialogTitle">{title}</h2>
    {children}
  </dialog>;
}

function ActionButtons({ busy, close, label }) {
  return <div className="dialog-actions">
    <button type="button" className="outline" onClick={close} disabled={busy}>Cancel</button>
    <button type="submit" className="primary" disabled={busy}>{label}</button>
  </div>;
}

export function ReturnDialog({ order, reasons, submitReturn, close, busy }) {
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setError('');
    try {
      await submitReturn(order.id, new FormData(event.currentTarget).get('reason'));
    } catch (failure) {
      setError(failure.message);
    }
  }
  return <Modal title="Start a return" close={close} busy={busy}>
    <p>{order.product} · {order.id} · Estimated refund {money(order.total)}</p>
    <p>Send the item and original accessories back for inspection. We’ll refund your original payment method once the return is approved.</p>
    <form onSubmit={submit}>
      <label htmlFor="refundReason">Reason for return</label>
      <select id="refundReason" name="reason" defaultValue="" required>
        <option value="" disabled>Choose a reason</option>
        {reasons.map(reason => <option key={reason}>{reason}</option>)}
      </select>
      <p className="form-error" role="alert">{error}</p>
      <ActionButtons busy={busy} close={close} label="Submit return request" />
    </form>
  </Modal>;
}

export function TicketDialog({ transcript, submitTicket, close, busy }) {
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setError('');
    const fields = new FormData(event.currentTarget);
    try {
      await submitTicket(fields.get('subject'), fields.get('details'), fields.has('attachChat') ? transcript : []);
    } catch (failure) {
      setError(failure.message);
    }
  }
  return <Modal title="Contact support" close={close} busy={busy}>
    <p>Tell our support team a little about the issue.</p>
    <form onSubmit={submit}>
      <label htmlFor="ticketSubject">Subject</label>
      <input id="ticketSubject" type="text" name="subject" maxLength={150} required placeholder="A short summary" />
      <label htmlFor="ticketDetails">What happened?</label>
      <textarea id="ticketDetails" name="details" maxLength={3000} required placeholder="Describe the issue and what you have tried." />
      {transcript.length > 0 && <label className="attach-option">
        <input type="checkbox" name="attachChat" defaultChecked /> Attach recent chat messages ({transcript.length})
      </label>}
      <p className="form-error" role="alert">{error}</p>
      <ActionButtons busy={busy} close={close} label="Submit ticket" />
    </form>
  </Modal>;
}

export function Settings({ data, engine, previewDate, trace, apply, download, close }) {
  return <Modal title="Demo settings" close={close}>
    <form id="settings" onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      apply(fields.get('engine'), fields.get('preview') || data.demoDate);
    }}>
      <label htmlFor="engine">Assistant engine</label>
      <select id="engine" name="engine" defaultValue={engine}>
        <option value="demo">Demo assistant (scripted, no API key)</option>
        <option value="live" disabled={!data.live}>Live AI (Gemini)</option>
      </select>
      <p className="settings-note">{data.live
        ? 'Gemini uses published help articles and your account’s records. Changing the assistant starts a new chat.'
        : 'Set GEMINI_API_KEY on the server to enable live Gemini.'}</p>
      <label htmlFor="previewDate">Preview return progress on</label>
      <input type="date" name="preview" id="previewDate" min={data.demoDate} defaultValue={previewDate} />
      <details><summary>Latest tool activity</summary><pre>{trace.length ? JSON.stringify(trace, null, 2) : 'No tool calls yet.'}</pre>
        <button type="button" className="outline" onClick={download}>Export session JSON</button>
      </details>
      <ActionButtons close={close} label="Apply & close" />
    </form>
  </Modal>;
}
