import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router';
import { FormField, inputClass } from '../components/form/FormField';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { AuthCard } from '../features/auth/AuthCard';
import { registerFormSchema, type RegisterFormValues } from '../features/auth/authFormSchemas';
import { useAuth } from '../features/auth/authContext';
import { toApiError } from '../lib/apiError';

export function RegisterPage() {
  const { register: registerAccount, user } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({ resolver: zodResolver(registerFormSchema) });

  if (user) return <Navigate to="/dashboard" replace />;

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await registerAccount(values);
      void navigate('/dashboard', { replace: true });
    } catch (err) {
      const info = toApiError(err);
      if (info.code === 'EMAIL_TAKEN') setError('email', { message: info.message });
      else setServerError(info.message);
    }
  });

  return (
    <AuthCard title="Create your founder account" subtitle="Set up your startup and step into the arena.">
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="space-y-4">
        {serverError && <Alert tone="error" title={serverError} />}
        <FormField id="fullName" label="Full name" error={errors.fullName?.message}>
          <input
            id="fullName"
            autoComplete="name"
            className={inputClass}
            aria-invalid={!!errors.fullName}
            {...register('fullName')}
          />
        </FormField>
        <FormField id="email" label="Email" error={errors.email?.message}>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className={inputClass}
            aria-invalid={!!errors.email}
            {...register('email')}
          />
        </FormField>
        <FormField
          id="password"
          label="Password"
          hint="8+ characters with at least one letter and one number."
          error={errors.password?.message}
        >
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            className={inputClass}
            aria-invalid={!!errors.password}
            {...register('password')}
          />
        </FormField>
        <Button type="submit" busy={isSubmitting} className="w-full">
          Create account
        </Button>
        <p className="text-center text-sm text-ink-300">
          Already registered?{' '}
          <Link to="/login" className="text-gold-400 hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
