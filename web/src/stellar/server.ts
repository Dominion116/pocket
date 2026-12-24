/** Talks to the Pocket server, which creates wallets and pays the network fees. */
export const SERVER = (import.meta.env.VITE_SERVER as string | undefined) ?? 'https://pocket-server.limbotech116.workers.dev';

/** A contract or the server said no. `by` and `number` say which rule was broken. */
export class Refused extends Error {
  by?: string;
  number?: number;
  constructor(message: string, by?: string, number?: number) { super(message); this.by = by; this.number = number; }
}

export async function ask<T>(path: string, body: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(SERVER + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('Pocket could not reach its server. Check your connection and try again.');
  }
  const answer = (await response.json().catch(() => ({ message: 'The server gave an answer that Pocket could not read. Please try again.' }))) as T & { message?: string; by?: string; number?: number };
  if (!response.ok) throw new Refused(answer.message ?? 'The server could not do this.', answer.by, answer.number);
  return answer;
}
