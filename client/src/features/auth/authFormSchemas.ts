import { z } from 'zod';

/** Mirrors the server rules so users get instant feedback (the server still validates). */
const email = z.string().trim().min(1, 'Email is required').pipe(z.email('Enter a valid email address'));

export const loginFormSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

export const registerFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(80, 'Name is too long'),
  email,
  password: z
    .string()
    .min(8, 'At least 8 characters')
    .max(72, 'At most 72 characters')
    .regex(/[A-Za-z]/, 'Include at least one letter')
    .regex(/\d/, 'Include at least one number'),
});

export type LoginFormValues = z.input<typeof loginFormSchema>;
export type RegisterFormValues = z.input<typeof registerFormSchema>;
