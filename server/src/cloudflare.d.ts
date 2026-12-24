/** The few parts of Cloudflare that the server uses. */
declare module 'cloudflare:workers' {
  export class DurableObject<Env> {
    constructor(state: unknown, env: Env);
    protected env: Env;
  }
}
type Namespace<T> = { idFromName(name: string): unknown; get(id: unknown): T };
