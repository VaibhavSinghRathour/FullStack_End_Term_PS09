import { describe, expect, it } from 'vitest';
import {
  FIELD_LABELS,
  FORM_SECTIONS,
  MONEY_KEYS,
  PROFITABILITY_LABELS,
  REQUIRED_TO_PITCH,
  STAGE_LABELS,
} from './startupFields';
import { PROFITABILITY, STAGES } from './startupTypes';

describe('startupFields configuration', () => {
  it('provides human-readable labels for every stage and profitability enum', () => {
    for (const stage of STAGES) {
      expect(STAGE_LABELS[stage]).toBeTruthy();
    }
    for (const status of PROFITABILITY) {
      expect(PROFITABILITY_LABELS[status]).toBeTruthy();
    }
  });

  it('exposes labels for every required pitch field and money field', () => {
    for (const key of REQUIRED_TO_PITCH) {
      expect(FIELD_LABELS[key]).toBeTruthy();
    }
    for (const key of MONEY_KEYS) {
      expect(FIELD_LABELS[key]).toBeTruthy();
    }
  });

  it('organizes fields into six distinct form sections without duplicate keys', () => {
    expect(FORM_SECTIONS).toHaveLength(6);
    const keys = FORM_SECTIONS.flatMap((section) => section.fields.map((field) => field.key));
    expect(new Set(keys).size).toBe(keys.length);
  });
});
