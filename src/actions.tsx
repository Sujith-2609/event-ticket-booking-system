import { useState, type FormEvent } from 'react';
import { api, date, money, type Show, type Booking } from './api.ts';
import { Modal } from './ui.tsx';

export type Action =
  | { kind: 'book' | 'seats' | 'edit' | 'delete'; show: Show }
  | { kind: 'new' }
  | { kind: 'cancel'; booking: Booking };
const titles = {
  book: 'Book tickets',
  seats: 'Add seats',
  edit: 'Edit event',
  delete: 'Delete event',
  new: 'New event',
  cancel: 'Cancel booking',
};
const localDate = (iso: string) => {
  const d = new Date(iso);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export function ActionDialog({
  action,
  close,
  done,
}: {
  action: Action;
  close: () => void;
  done: (message: string) => void;
}) {
  const show = 'show' in action ? action.show : undefined;
  const [qty, setQty] = useState('1'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const editor = action.kind === 'new' || action.kind === 'edit';
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      if (editor) {
        const input: Record<string, string | number> = {
          name: String(data.get('name')),
          code: String(data.get('code')),
          venue: String(data.get('venue')),
          category: String(data.get('category')),
          price: Number(data.get('price')),
          startsAt: new Date(String(data.get('startsAt'))).toISOString(),
          seatsAvailable: Number(data.get('seatsAvailable')),
        };
        if (show) {
          // Send only edited fields so a price edit cannot overwrite newly booked seats.
          for (const key of Object.keys(input))
            if (input[key] === show[key as keyof Show]) delete input[key];
          if (String(data.get('startsAt')) === localDate(show.startsAt))
            delete input.startsAt;
        }
        await api(
          show ? '/events/' + show.id : '/events',
          show ? 'PUT' : 'POST',
          input,
        );
        done(show ? 'Event updated.' : 'Event added to the program.');
      } else if (action.kind === 'cancel') {
        await api('/bookings/' + action.booking.id + '/cancel', 'POST', {});
        done('Booking cancelled. Your tickets have been released.');
      } else if (action.kind === 'book') {
        await api('/events/' + action.show.id + '/book', 'POST', {
          tickets: Number(qty),
        });
        done('Tickets confirmed. Find them in My bookings.');
      } else if (action.kind === 'seats') {
        await api('/events/' + action.show.id + '/add-seats', 'POST', {
          seats: Number(qty),
        });
        done('Seats added.');
      } else if (action.kind === 'delete') {
        await api('/events/' + action.show.id, 'DELETE');
        done('Event removed from the catalog.');
      }
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <Modal title={titles[action.kind]} close={close} busy={busy}>
      <form onSubmit={submit} className="form-stack">
        {show && !editor && (
          <div className="summary">
            <strong>{show.name}</strong>
            <span>
              {date(show.startsAt)} · {show.venue}
            </span>
          </div>
        )}
        {editor && (
          <div className="editor-grid">
            {(
              [
                ['Event name', 'name'],
                ['Event code', 'code'],
                ['Venue', 'venue'],
                ['Category', 'category'],
              ] as const
            ).map(([label, key]) => (
              <label key={key}>
                {label}
                <input
                  name={key}
                  defaultValue={show?.[key]}
                  maxLength={
                    key === 'code' ? 40 : key === 'category' ? 60 : 160
                  }
                  required
                />
              </label>
            ))}
            <label className="wide">
              Starts at
              <input
                name="startsAt"
                type="datetime-local"
                defaultValue={show ? localDate(show.startsAt) : ''}
                required
              />
            </label>
            <label>
              Ticket price
              <input
                name="price"
                type="number"
                min="0"
                max="1000000"
                step=".01"
                defaultValue={show?.price}
                required
              />
            </label>
            <label>
              Available seats
              <input
                name="seatsAvailable"
                type="number"
                min="0"
                max="1000000"
                step="1"
                defaultValue={show?.seatsAvailable}
                required
              />
            </label>
          </div>
        )}
        {(action.kind === 'book' || action.kind === 'seats') && (
          <label>
            {action.kind === 'book' ? 'Tickets' : 'Additional seats'}
            <input
              type="number"
              min="1"
              step="1"
              max={
                action.kind === 'book' ? action.show.seatsAvailable : 1000000
              }
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
          </label>
        )}
        {action.kind === 'book' && (
          <div className="total">
            <span>Total</span>
            <strong>{money(Number(qty) * action.show.price)}</strong>
          </div>
        )}
        {action.kind === 'cancel' && (
          <p>
            Release {action.booking.tickets}{' '}
            {action.booking.tickets === 1 ? 'ticket' : 'tickets'} for{' '}
            <strong>{action.booking.event.name}</strong>?
          </p>
        )}
        {action.kind === 'delete' && (
          <p>
            Remove this event from the catalog? Existing bookings will stay in
            their owners’ histories.
          </p>
        )}
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy
            ? 'Saving…'
            : editor
              ? 'Save event'
              : action.kind === 'book'
                ? 'Confirm booking'
                : action.kind === 'cancel'
                  ? 'Confirm cancellation'
                  : action.kind === 'delete'
                    ? 'Delete event'
                    : 'Add seats'}
        </button>
      </form>
    </Modal>
  );
}
