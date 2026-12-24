/**
 * Keeps one small notebook for each family, with the names and requests that should not be public on Stellar.
 * The app encrypts a notebook before it arrives, so the server cannot read it. Whoever knows its long random name can
 * replace it, and only members of the family know that name.
 */
export type Page = { version: number; data: string };
export interface Notebooks {
  read(id: string): Promise<Page | undefined>;
  /** Saves a new version, but only if nobody else has saved one in the meantime. */
  write(id: string, page: Page): Promise<boolean>;
}

/** Whether a page may follow the one that is there now. The first version is 1. */
export const follows = (now: Page | undefined, next: Page) => next.version === (now?.version ?? 0) + 1;

/** Keeps notebooks only while the server runs, which is enough for work on a computer. */
export class MemoryNotebooks implements Notebooks {
  private pages = new Map<string, Page>();
  async read(id: string) { return this.pages.get(id); }
  async write(id: string, page: Page) {
    if (!follows(this.pages.get(id), page)) return false;
    this.pages.set(id, page);
    return true;
  }
}
