import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { api, date, money, type Show, type Booking } from './api.ts';
import { Icon, Poster } from './ui.tsx';
import type { Action } from './actions.tsx';

function useList<T>(path: string, rev: number) {
  const [records, setRecords] = useState<T[]>([]),
    [status, setStatus] = useState('Loading…');
  useEffect(() => {
    let current = true;
    setStatus('Loading…');
    api<T[]>(path)
      .then((rows) => {
        if (current) {
          setRecords(rows);
          setStatus('');
        }
      })
      .catch((err) => {
        if (current) setStatus(err.message);
      });
    return () => {
      current = false;
    };
  }, [path, rev]);
  return { records, status };
}
type Props = { rev: number; act: (action: Action) => void; now: number };
function Message({ text }: { text: string }) {
  return (
    <p className="empty" role="status">
      {text}
    </p>
  );
}
const initial = {
  name: '',
  venue: '',
  category: '',
  from: '',
  to: '',
  minPrice: '',
  maxPrice: '',
};
type Filters = typeof initial;
function FilterBar({
  filters,
  set,
}: {
  filters: Filters;
  set: Dispatch<SetStateAction<Filters>>;
}) {
  const [open, setOpen] = useState(false);
  const update = (key: keyof Filters, value: string) =>
    set((old) => ({ ...old, [key]: value }));
  const active = Object.values(filters).some(Boolean);
  return (
    <section className="filters" aria-label="Event filters">
      <div className="filter-line">
        <label className="search-box">
          <Icon name="search" />
          <input
            aria-label="Search by name"
            type="search"
            placeholder="Search events by name"
            value={filters.name}
            onChange={(e) => update('name', e.target.value)}
          />
        </label>
        <button
          className={'secondary ' + (open ? 'chosen' : '')}
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          <Icon name="filters" />
          Filters
        </button>
        {active && (
          <button className="text-btn" onClick={() => set(initial)}>
            Clear filters
          </button>
        )}
      </div>
      {open && (
        <div className="filter-fields">
          {(
            [
              ['Venue', 'venue', 'text'],
              ['Category', 'category', 'text'],
              ['From date (UTC)', 'from', 'date'],
              ['To date (UTC)', 'to', 'date'],
              ['Min price ($)', 'minPrice', 'number'],
              ['Max price ($)', 'maxPrice', 'number'],
            ] as const
          ).map(([label, key, type]) => (
            <label key={key}>
              {label}
              <input
                type={type}
                min={type === 'number' ? 0 : undefined}
                step={type === 'number' ? '.01' : undefined}
                value={filters[key]}
                onChange={(e) => update(key, e.target.value)}
              />
            </label>
          ))}
        </div>
      )}
    </section>
  );
}
function priceText(n: number) {
  return n === 0 ? 'Free' : money(n);
}
export function Catalog({ rev, act, now }: Props) {
  const [filters, set] = useState(initial);
  const params = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value),
  );
  const { records, status } = useList<Show>(
    '/events/search?' + params.toString(),
    rev,
  );
  const filtered = Object.values(filters).some(Boolean);
  return (
    <>
      <header className="masthead">
        <div>
          <p className="eyebrow">
            <span className="live-dot" />
            LIVE PROGRAM
          </p>
          <h1>
            The event <em>index.</em>
          </h1>
          <p className="deck">
            Concerts, culture, and courtside seats. Find your next event.
          </p>
        </div>
        <div className="hero-ticket" aria-hidden="true">
          <div className="ticket-main">
            <small>BOX OFFICE</small>
            <strong>ADMIT ONE</strong>
            <div className="barcode" />
          </div>
          <div className="ticket-tail">TICKET</div>
        </div>
      </header>
      <div className="section-head">
        <h2>Upcoming events</h2>
        <span>
          {status
            ? ''
            : records.length +
              ' ' +
              (records.length === 1 ? 'event' : 'events')}
        </span>
      </div>
      <FilterBar filters={filters} set={set} />
      {status ? (
        <Message text={status} />
      ) : records.length === 0 ? (
        <Message
          text={
            filtered
              ? 'No matching events. Try changing your filters.'
              : 'No upcoming events are listed.'
          }
        />
      ) : (
        <div className="cards">
          {records.map((show) => {
            const started = Date.parse(show.startsAt) <= now;
            return (
              <article className="event-card" key={show.id}>
                <Poster
                  genre={show.category}
                  code={show.code}
                  title={show.name}
                />
                <div className="card-body">
                  <div className="kicker">
                    <span>{show.category}</span>
                    <span>{show.code}</span>
                  </div>
                  <h3>{show.name}</h3>
                  <p className="detail">
                    <Icon name="calendar" />
                    {date(show.startsAt)}
                  </p>
                  <p className="detail">
                    <Icon name="pin" />
                    {show.venue}
                  </p>
                  <div className="card-foot">
                    <div>
                      <strong>{priceText(show.price)}</strong>
                      <small>{show.seatsAvailable} seats left</small>
                    </div>
                    <button
                      className="primary"
                      disabled={started || !show.seatsAvailable}
                      onClick={() => act({ kind: 'book', show })}
                    >
                      {started
                        ? 'Started'
                        : show.seatsAvailable
                          ? 'Book tickets'
                          : 'Sold out'}
                      {!!show.seatsAvailable && !started && (
                        <Icon name="arrow" size={15} />
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
export function Bookings({ rev, act, now }: Props) {
  const { records, status } = useList<Booking>('/bookings/me', rev);
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">TICKET WALLET</p>
        <h1>
          My <em>bookings.</em>
        </h1>
      </header>
      {status ? (
        <Message text={status} />
      ) : !records.length ? (
        <div className="empty">
          <p>Your ticket wallet is empty.</p>
          <a href="#events">Browse upcoming events</a>
        </div>
      ) : (
        <div className="wallet">
          {records.map((b) => (
            <article key={b.id} className="receipt">
              <div className="receipt-art">
                <Poster
                  genre={b.event.category}
                  title={b.event.name}
                  code={b.event.code}
                />
              </div>
              <div className="receipt-body">
                <p className="eyebrow">
                  BOOKING #{String(b.id).padStart(5, '0')}
                </p>
                <h2>{b.event.name}</h2>
                <p className="detail">
                  <Icon name="calendar" />
                  {date(b.event.startsAt)}
                </p>
                <p className="detail">
                  <Icon name="pin" />
                  {b.event.venue}
                </p>
                <small>Booked {date(b.bookedAt)}</small>
              </div>
              <div className="receipt-total">
                <span className={'badge ' + b.status}>
                  {b.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                </span>
                <strong>{money(b.totalPrice)}</strong>
                <span>
                  {b.tickets} {b.tickets === 1 ? 'ticket' : 'tickets'}
                </span>
                {b.status === 'confirmed' &&
                  Date.parse(b.event.startsAt) > now && (
                    <button
                      className="text-btn"
                      onClick={() => act({ kind: 'cancel', booking: b })}
                    >
                      Cancel booking
                    </button>
                  )}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
export function Manage({ rev, act }: Props) {
  const { records, status } = useList<Show>('/admin/events', rev);
  return (
    <>
      <header className="page-head manage-head">
        <div>
          <p className="eyebrow">ORGANIZER DESK</p>
          <h1>
            Manage <em>events.</em>
          </h1>
        </div>
        <button className="primary" onClick={() => act({ kind: 'new' })}>
          <Icon name="plus" />
          New event
        </button>
      </header>
      {status ? (
        <Message text={status} />
      ) : !records.length ? (
        <Message text="Add your first event to open the program." />
      ) : (
        <div className="admin-list">
          {records.map((show) => (
            <article key={show.id} className="admin-row">
              <div>
                <p className="eyebrow">
                  {show.code} · {show.category}
                </p>
                <h3>{show.name}</h3>
                <p className="detail">
                  {date(show.startsAt)} · {show.venue}
                </p>
              </div>
              <div className="inventory">
                <strong>{priceText(show.price)}</strong>
                <span>{show.seatsAvailable} seats</span>
              </div>
              <div className="admin-actions">
                {(['edit', 'seats', 'delete'] as const).map((kind) => (
                  <button
                    key={kind}
                    className="secondary"
                    onClick={() => act({ kind, show })}
                  >
                    {kind === 'edit'
                      ? 'Edit'
                      : kind === 'seats'
                        ? 'Add seats'
                        : 'Delete'}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
