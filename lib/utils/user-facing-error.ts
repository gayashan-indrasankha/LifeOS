/** An expected failure whose message is safe and useful to show in the interface. */
export class UserFacingError extends Error {
  override name = 'UserFacingError';
}
