const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a well-formed UUID. Ids from URLs are checked before they reach SQL, so bad ids read as "not found". */
export function isUuid(value: string): boolean {
  return UUID.test(value);
}
