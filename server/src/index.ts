/** Runs the server on a computer, or on a host such as Render. */
import { start } from './start.ts';

start().then((app) => app.listen({ port: Number(process.env.PORT ?? 8787), host: '0.0.0.0' })).catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
