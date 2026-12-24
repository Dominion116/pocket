/** Checks what arrives, so that the rest of the server only sees details in the right form. */
export type Shape =
  | { type: 'string'; pattern: RegExp; max?: number }
  | { type: 'integer'; max: number } // It has to be zero or more.
  | { type: 'list'; max: number; of: Shape };

function fits(shape: Shape, value: unknown): boolean {
  switch (shape.type) {
    case 'string': return typeof value === 'string' && value.length <= (shape.max ?? 200) && shape.pattern.test(value);
    case 'integer': return Number.isInteger(value) && Number(value) >= 0 && Number(value) <= shape.max;
    case 'list': return Array.isArray(value) && value.length <= shape.max && value.every((item) => fits(shape.of, item));
  }
}

/** Says whether an object has exactly these fields, and whether each of them fits. */
export function check(fields: Record<string, Shape>, data: unknown): boolean {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return false;
  const names = Object.keys(fields);
  return Object.keys(data).length === names.length && names.every((n) => Object.hasOwn(data, n) && fits(fields[n], (data as Record<string, unknown>)[n]));
}
