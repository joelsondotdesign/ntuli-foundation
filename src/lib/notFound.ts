/** Is this Payload's NotFound error (HTTP 404), as opposed to a real failure? */
export function isNotFoundError(err: unknown): boolean {
  const e = err as { name?: unknown; status?: unknown } | null;
  return !!e && typeof e === "object" && (e.name === "NotFound" || e.status === 404);
}
