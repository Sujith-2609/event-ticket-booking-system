export type Session = {
  token: string;
  user: { id: number; email: string; role: 'user' | 'admin' };
};
export type Show = {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  price: number;
  seatsAvailable: number;
};
export type Booking = {
  id: number;
  event: Pick<Show, 'id' | 'code' | 'name' | 'venue' | 'category' | 'startsAt'>;
  totalPrice: number;
  tickets: number;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
};
export const money = (price: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: price % 1 ? 2 : 0,
    minimumFractionDigits: price % 1 ? 2 : 0,
  }).format(price);
export const date = (time: string) =>
  new Date(time).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
export function getSession(): Session | null {
  try {
    return JSON.parse(sessionStorage.getItem('boxoffice') || 'null');
  } catch {
    return null;
  }
}
export async function api<T>(
  route: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const session = getSession();
  const res = await fetch('/api' + route, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(session && { Authorization: 'Bearer ' + session.token }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    if (res.status === 401 && session && !route.startsWith('/auth/'))
      window.dispatchEvent(new Event('session-expired'));
    const problem = await res.json().catch(() => ({}));
    throw new Error(problem.error || 'Request failed. Try again.');
  }
  return res.status === 204 ? (undefined as T) : res.json();
}
