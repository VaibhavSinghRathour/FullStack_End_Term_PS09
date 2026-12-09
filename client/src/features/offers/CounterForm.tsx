import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type Resolver } from 'react-hook-form';
import { FormField, inputClass } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import type { CounterPayload } from './offerApi';
import {
  COUNTER_FIELDS,
  counterDefaults,
  counterSchemaFor,
  toCounterPayload,
  type CounterValues,
} from './counterFields';
import type { Terms } from './offerTypes';

interface CounterFormProps {
  offerId: string;
  current: Terms;
  /** Returns server-side field errors (if any) so they can be shown next to the inputs. */
  onSubmit: (payload: CounterPayload) => Promise<Record<string, string> | undefined>;
  onCancel: () => void;
}

/** Counteroffer: same deal type as the offer, new numbers. The server validates every value. */
export function CounterForm({ offerId, current, onSubmit, onCancel }: CounterFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CounterValues>({
    resolver: zodResolver(counterSchemaFor(current.type)) as Resolver<CounterValues>,
    defaultValues: counterDefaults(current),
  });

  const submit = handleSubmit(async (values) => {
    const fieldErrors = await onSubmit(toCounterPayload(current.type, values));
    for (const [field, message] of Object.entries(fieldErrors ?? {})) {
      if (COUNTER_FIELDS[current.type].some((f) => f.key === field)) {
        setError(field as keyof CounterValues, { message });
      }
    }
  });

  return (
    <form
      onSubmit={(e) => void submit(e)}
      noValidate
      className="space-y-3 rounded-xl border border-navy-600 bg-navy-900 p-3 sm:p-4"
    >
      <p className="text-sm text-ink-300">
        Propose your own numbers. The investor will accept or reject them as written.
      </p>
      {COUNTER_FIELDS[current.type].map((field) => {
        const id = `${offerId}-${field.key}`;
        return (
          <FormField
            key={field.key}
            id={id}
            label={field.label}
            hint={field.hint}
            error={errors[field.key]?.message}
          >
            <input
              id={id}
              type="text"
              inputMode={field.kind === 'percent' ? 'decimal' : 'numeric'}
              aria-invalid={!!errors[field.key]}
              className={inputClass}
              {...register(field.key)}
            />
          </FormField>
        );
      })}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" busy={isSubmitting}>
          {isSubmitting ? 'Waiting for the investor…' : 'Send counteroffer'}
        </Button>
      </div>
    </form>
  );
}
