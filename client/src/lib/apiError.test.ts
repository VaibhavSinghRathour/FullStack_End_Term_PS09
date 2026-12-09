import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { toApiError } from './apiError';

function makeAxiosError(status: number | undefined, data: unknown): AxiosError {
  const headers = new AxiosHeaders();
  const response =
    status === undefined ? undefined : { status, statusText: 'Err', headers, config: { headers }, data };
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', { headers }, undefined, response);
}

describe('toApiError', () => {
  it('parses the standard API error envelope and extracts first message per field', () => {
    const err = makeAxiosError(400, {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Some fields are invalid',
        details: [
          { field: 'name', message: 'Name is required' },
          { field: 'name', message: 'Duplicate name message should not overwrite' },
          { field: null, message: 'General detail' },
        ],
      },
    });

    expect(toApiError(err)).toEqual({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Some fields are invalid',
      fieldErrors: { name: 'Name is required' },
    });
  });

  it('returns NETWORK_ERROR when Axios has no response', () => {
    const err = makeAxiosError(undefined, undefined);
    expect(toApiError(err)).toEqual({
      status: null,
      code: 'NETWORK_ERROR',
      message: 'Cannot reach the server. Is the API running?',
      fieldErrors: {},
    });
  });

  it('returns HTTP_ERROR for non-envelope server responses', () => {
    const err = makeAxiosError(502, 'Bad Gateway');
    expect(toApiError(err)).toEqual({
      status: 502,
      code: 'HTTP_ERROR',
      message: 'Something went wrong. Please try again.',
      fieldErrors: {},
    });
  });

  it('returns UNKNOWN for non-Axios errors', () => {
    expect(toApiError(new Error('unexpected'))).toEqual({
      status: null,
      code: 'UNKNOWN',
      message: 'Something went wrong. Please try again.',
      fieldErrors: {},
    });
  });
});
