import { useState } from 'react';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { StartupDetails } from './StartupDetails';
import { FIELD_LABELS, REQUIRED_TO_PITCH } from './startupFields';
import type { StartupPayload } from './startupFormSchema';

interface ConfirmProfileProps {
  payload: StartupPayload;
  fromDeck: boolean;
  onBack: () => void;
  onConfirm: () => Promise<void>;
  error: string | null;
}

/** Final review step. Nothing is saved until the founder ticks the box and presses Save. */
export function ConfirmProfile({ payload, fromDeck, onBack, onConfirm, error }: ConfirmProfileProps) {
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const missing = REQUIRED_TO_PITCH.filter((key) => payload[key] === null || payload[key] === undefined);

  async function handleSave() {
    setSaving(true);
    try {
      await onConfirm();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {missing.length > 0 ? (
        <Alert tone="warning" title="Some details investors will ask about are missing">
          You can still save — the profile is marked incomplete until you add:{' '}
          {missing.map((k) => FIELD_LABELS[k] ?? k).join(', ')}.
        </Alert>
      ) : (
        <Alert tone="success" title="Profile is complete and ready for the arena." />
      )}
      {fromDeck && (
        <Alert tone="info">
          Parts of this profile were drafted by AI from your deck. You're responsible for its accuracy — check
          each value before confirming.
        </Alert>
      )}

      <StartupDetails values={payload} highlight={missing} />

      {error && <Alert tone="error" title={error} />}

      <div className="rounded-2xl border border-navy-600 bg-navy-800/70 p-4 sm:p-6">
        <label className="flex items-start gap-3 text-sm text-ink-50">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => {
              setChecked(e.target.checked);
            }}
            className="mt-0.5 size-4 accent-gold-400"
          />
          I've reviewed this profile and confirm it accurately describes my startup.
        </label>
        <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onBack} disabled={saving}>
            Back to edit
          </Button>
          <Button onClick={() => void handleSave()} disabled={!checked} busy={saving}>
            Save startup
          </Button>
        </div>
      </div>
    </div>
  );
}
