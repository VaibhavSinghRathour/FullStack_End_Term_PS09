import type { ProfileStatus } from '../models/Startup.js';
import { REQUIRED_FOR_COMPLETE } from './startupFields.js';

/** Server-computed completeness. Clients cannot set this. */
export function computeProfileStatus(profile: Partial<Record<string, unknown>>): {
  profileStatus: ProfileStatus;
  missingFields: string[];
} {
  const missingFields = REQUIRED_FOR_COMPLETE.filter((field) => {
    const value = profile[field];
    return value === null || value === undefined || value === '';
  });
  return { profileStatus: missingFields.length === 0 ? 'COMPLETE' : 'INCOMPLETE', missingFields };
}
