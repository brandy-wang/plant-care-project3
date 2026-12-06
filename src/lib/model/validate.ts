/** Throws a RangeError naming the parameter when `value` is outside [min, max] or not finite. */
export function assertInRange(name: string, value: number, min: number, max: number): void {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`${name} must be between ${min} and ${max}, got ${value}`);
  }
}

/** Throws a RangeError naming the parameter when `value` is not a whole number ≥ 0. */
export function assertWholeDays(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a whole number ≥ 0, got ${value}`);
  }
}
