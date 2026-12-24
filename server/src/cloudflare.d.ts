/** The few parts of Cloudflare that the server uses. */
declare module 'cloudflare:workers' {
  export class DurableObject<Env> {
    constructor(state: State, env: Env);
    protected ctx: State;
    protected env: Env;
  }
}
type State = {
  storage: {
    get<T>(key: string): Promise<T | undefined>;
    put<T>(key: string, value: T): Promise<void>;
    deleteAll(): Promise<void>;
    setAlarm(time: number): Promise<void>;
  };
};
type Namespace<T> = { idFromName(name: string): unknown; get(id: unknown): T };
