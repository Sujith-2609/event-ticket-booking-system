import { useEffect, useRef, type ReactNode } from 'react';

const paths = {
  ticket: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6Zm12 1v2m0 2v2m0 2v2',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  search: 'M20 20l-5-5m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Zm-5 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  calendar: 'M4 6h16v14H4zM7 3v6m10-6v6M4 11h16',
  filters: 'M3 7h9m4 0h5M3 17h3m4 0h11M12 4v6M6 14v6',
  close: 'm6 6 12 12M18 6 6 18',
  exit: 'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  plus: 'M12 4v16M4 12h16',
};
export function Icon({
  name,
  size = 18,
}: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <span className="brandmark">
        <Icon name="ticket" size={27} />
      </span>
      Box Office<span className="brand-dot">.</span>
    </span>
  );
}
export function Modal({
  title,
  children,
  close,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      aria-labelledby="modal-title"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id="modal-title">{title}</h2>
        <button
          className="icon-btn"
          onClick={close}
          disabled={busy}
          aria-label="Close"
        >
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Poster({
  genre,
  title,
  code,
  large = false,
}: {
  genre: string;
  title: string;
  code: string;
  large?: boolean;
}) {
  const style: Record<string, string> = {
    concert: 'waves',
    conference: 'orbit',
    sports: 'court',
    theatre: 'stage',
    workshop: 'steps',
  };
  const theme = style[genre.toLowerCase()] || 'orbit';
  return (
    <div
      className={'poster ' + theme + (large ? ' large' : '')}
      aria-hidden="true"
    >
      <div className="poster-graphic">
        {Array.from({ length: 20 }, (_, i) => (
          <i key={i} style={{ '--i': i } as React.CSSProperties} />
        ))}
      </div>
      <div className="poster-copy">
        <span>{genre.toUpperCase()} SERIES</span>
        <strong>{title}</strong>
        <small>{code}</small>
      </div>
      <div className="poster-stub">
        <span>ADMIT ONE</span>
      </div>
    </div>
  );
}
