import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, type ReactNode } from 'react';
import { useForm, type Path } from 'react-hook-form';
import { FormField, inputClass } from '../../components/form/FormField';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { FieldStatusBadge } from './FieldStatusBadge';
import { FORM_SECTIONS, type FieldConfig } from './startupFields';
import { EMPTY_FORM, startupFormSchema, type StartupFormValues } from './startupFormSchema';
import type { DraftField } from './startupTypes';

interface StartupFormProps {
  defaultValues: StartupFormValues;
  submitLabel: string;
  onSubmit: (values: StartupFormValues) => Promise<void> | void;
  /** AI draft metadata — when present, each field shows where its value came from. */
  draft?: Record<string, DraftField> | null;
  serverError?: string | null;
  serverFieldErrors?: Record<string, string>;
  secondaryAction?: ReactNode;
}

export function StartupForm({
  defaultValues,
  submitLabel,
  onSubmit,
  draft,
  serverError,
  serverFieldErrors,
  secondaryAction,
}: StartupFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<StartupFormValues>({ resolver: zodResolver(startupFormSchema), defaultValues });

  useEffect(() => {
    for (const [field, message] of Object.entries(serverFieldErrors ?? {})) {
      if (field in EMPTY_FORM) setError(field as Path<StartupFormValues>, { message });
    }
  }, [serverFieldErrors, setError]);

  const submit = handleSubmit(async (values) => {
    await onSubmit(values);
  });

  function renderControl(field: FieldConfig) {
    const error = errors[field.key]?.message;
    const common = {
      id: field.key,
      'aria-invalid': !!error,
      'aria-describedby': error ? `${field.key}-error` : field.hint ? `${field.key}-hint` : undefined,
      className: inputClass,
      ...register(field.key),
    };
    if (field.kind === 'textarea') return <textarea rows={3} {...common} />;
    if (field.kind === 'money')
      return <input type="text" inputMode="numeric" placeholder="e.g. 5000000" {...common} />;
    if (field.kind === 'select') {
      return (
        <select {...common}>
          <option value="">Not specified</option>
          {field.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    }
    return <input type="text" {...common} />;
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="space-y-6">
      {serverError && <Alert tone="error" title={serverError} />}
      {FORM_SECTIONS.map((section) => (
        <fieldset
          key={section.title}
          className="rounded-2xl border border-navy-600 bg-navy-800/70 p-4 sm:p-6"
        >
          <legend className="px-1 font-display text-lg font-semibold">{section.title}</legend>
          <div className="mt-2 grid gap-4">
            {section.fields.map((field) => (
              <FormField
                key={field.key}
                id={field.key}
                label={field.label}
                hint={field.hint}
                error={errors[field.key]?.message}
                badge={draft ? <FieldStatusBadge field={draft[field.key]} /> : undefined}
              >
                {renderControl(field)}
              </FormField>
            ))}
          </div>
        </fieldset>
      ))}
      {Object.keys(errors).length > 0 && <Alert tone="error" title="Please fix the highlighted fields." />}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {secondaryAction}
        <Button type="submit" busy={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
