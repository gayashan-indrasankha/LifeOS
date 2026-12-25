/** PostgreSQL error code, whether or not Drizzle wrapped the driver's error. */
export function databaseErrorCode(error: unknown): string | undefined {
  const { code, cause } = (error ?? {}) as { code?: string; cause?: { code?: string } };
  return cause?.code ?? code;
}

export const isForeignKeyViolation = (error: unknown) => databaseErrorCode(error) === '23503';
