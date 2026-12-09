import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { inputClass } from '../../components/form/FormField';
import { Button } from '../../components/ui/Button';
import { ANSWER_MAX, answerFormSchema, type AnswerFormValues } from './pitchTypes';

interface AnswerFormProps {
  /** Resets the textbox for each new question. */
  turnId: string;
  onSubmit: (answer: string) => Promise<void>;
}

export function AnswerForm({ turnId, onSubmit }: AnswerFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<AnswerFormValues>({ resolver: zodResolver(answerFormSchema), defaultValues: { answer: '' } });
  const length = useWatch({ control, name: 'answer' }).length;
  const id = `answer-${turnId}`;

  const submit = handleSubmit(async ({ answer }) => {
    await onSubmit(answer);
  });

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="space-y-3">
      <label htmlFor={id} className="text-sm font-medium text-ink-50">
        Your answer
      </label>
      <textarea
        id={id}
        rows={5}
        disabled={isSubmitting}
        aria-invalid={!!errors.answer}
        aria-describedby={`${id}-meta`}
        placeholder="Be specific — investors reward clear, honest numbers and examples."
        className={inputClass}
        {...register('answer')}
      />
      <div id={`${id}-meta`} className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-coral-400">{errors.answer?.message}</span>
        <span className={length > ANSWER_MAX ? 'text-coral-400' : 'text-ink-500'}>
          {length}/{ANSWER_MAX}
        </span>
      </div>
      <Button type="submit" busy={isSubmitting} className="w-full sm:w-auto">
        {isSubmitting ? 'Investor is considering your answer…' : 'Submit answer'}
      </Button>
    </form>
  );
}
