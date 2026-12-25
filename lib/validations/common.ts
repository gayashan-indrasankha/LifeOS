import { z } from '@/lib/validations/zod';

/** PostgreSQL rejects NUL characters in text, so drop them before validating. */
export const text = () =>
  z
    .string()
    .overwrite((value) => value.replaceAll('\u0000', ''))
    .trim();

/** A real calendar day within the range that both PostgreSQL and `Date` handle. */
export const calendarDate = z.iso
  .date()
  .refine((value) => value >= '1900-01-01' && value <= '2200-12-31', 'Choose a valid date.');

export const title = text().min(1, 'Enter a title.').max(160);
export const area = text().min(1, 'Choose an area.').max(80);
export const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm time');

// Forms send an empty string for a field that was left blank.
const blankToNull = <T>(value: T | '') => (value === '' ? null : value);

export const optionalText = (max: number) => text().max(max).transform(blankToNull);
export const optionalDate = z.union([calendarDate, z.literal('')]).transform(blankToNull);
export const optionalTime = z.union([time, z.literal('')]).transform(blankToNull);
export const optionalId = z.union([z.uuid(), z.literal('')]).transform(blankToNull);
export const optionalUrl = z
  .union([z.url({ protocol: /^https?$/ }), z.literal('')])
  .transform(blankToNull);
export const optionalInt = (min: number, max: number) =>
  z.union([z.literal(''), z.coerce.number().int().min(min).max(max)]).transform(blankToNull);
export const optionalRating = optionalInt(1, 5);
export const optionalMinutes = optionalInt(1, 1440);
