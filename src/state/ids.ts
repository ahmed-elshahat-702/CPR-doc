let counter = 0;

export function createId(): string {
  counter = (counter + 1) % 1_000_000;
  const time = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `${time}-${counter.toString(36)}-${random}`;
}
