import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { FormField, inputClass } from '../components/form/FormField';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { AuthCard } from '../features/auth/AuthCard';
import { loginFormSchema, type LoginFormValues } from '../features/auth/authFormSchemas';
import { useAuth } from '../features/auth/authContext';
import { toApiError } from '../lib/apiError';

export function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginFormSchema) });

  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard';
  if (user) return <Navigate to={from} replace />;

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await login(values);
      void navigate(from, { replace: true });
    } catch (err) {
      setServerError(toApiError(err).message);
    }
  });

  return (
    <AuthCard title="Welcome back" subtitle="Log in to continue preparing your pitch.">
      <form onSubmit={(e) => void onSubmit(e)} noValidate className="space-y-4">
        {serverError && <Alert tone="error" title={serverError} />}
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
        <FormField id="password" label="Password" error={errors.password?.message}>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            className={inputClass}
            aria-invalid={!!errors.password}
            {...register('password')}
          />
        </FormField>
        <Button type="submit" busy={isSubmitting} className="w-full">
          Log in
        </Button>
        <p className="text-center text-sm text-ink-300">
          New founder?{' '}
          <Link to="/register" className="text-gold-400 hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
