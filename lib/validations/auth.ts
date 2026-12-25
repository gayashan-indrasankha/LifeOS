import { z } from '@/lib/validations/zod';

export const ProfileNameSchema = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(80, 'Name must be at most 80 characters');

export const EmailSchema = z.email('Enter a valid email address').max(320);

export const NewPasswordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(128, 'Use at most 128 characters');

export const CodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit code');

const confirmed = <T extends { password: string; confirmPassword: string }>(values: T) =>
  values.password === values.confirmPassword;
const mismatch = { message: 'Passwords do not match', path: ['confirmPassword'] };

export const LoginSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1, 'Password is required'),
});

export const RegisterSchema = z
  .object({
    name: ProfileNameSchema,
    email: EmailSchema,
    password: NewPasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine(confirmed, mismatch);

export const ForgotPasswordSchema = z.object({ email: EmailSchema });

export const ResetPasswordSchema = z
  .object({
    code: CodeSchema,
    password: NewPasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine(confirmed, mismatch);

export const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    password: NewPasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine(confirmed, mismatch);

export const ChangeEmailSchema = z.object({
  newEmail: EmailSchema,
  password: z.string().min(1, 'Enter your current password'),
});

export type LoginValues = z.infer<typeof LoginSchema>;
export type RegisterValues = z.infer<typeof RegisterSchema>;
export type ForgotPasswordValues = z.infer<typeof ForgotPasswordSchema>;
export type ResetPasswordValues = z.infer<typeof ResetPasswordSchema>;
export type ChangePasswordValues = z.infer<typeof ChangePasswordSchema>;
export type ChangeEmailValues = z.infer<typeof ChangeEmailSchema>;
