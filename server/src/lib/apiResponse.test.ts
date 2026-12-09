import type { Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './apiError.js';
import { sendFailure, sendSuccess } from './apiResponse.js';

function mockResponse() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  return { res: { status } as unknown as Response, status, json };
}

describe('ApiError', () => {
  it('stores status, code, message, and optional details', () => {
    const err = new ApiError(409, 'EDIT_CONFLICT', 'Conflict', { version: 2 });
    expect(err.name).toBe('ApiError');
    expect(err.status).toBe(409);
    expect(err.code).toBe('EDIT_CONFLICT');
    expect(err.message).toBe('Conflict');
    expect(err.details).toEqual({ version: 2 });
  });

  it('defaults details to null', () => {
    const err = new ApiError(404, 'NOT_FOUND', 'Missing');
    expect(err.details).toBeNull();
  });
});

describe('sendSuccess & sendFailure', () => {
  it('writes the standard success envelope with default 200 status', () => {
    const { res, status, json } = mockResponse();
    sendSuccess(res, { id: '123' });
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith({ success: true, data: { id: '123' }, message: 'OK' });
  });

  it('writes custom status and message on success', () => {
    const { res, status, json } = mockResponse();
    sendSuccess(res, { created: true }, 'Created', 201);
    expect(status).toHaveBeenCalledWith(201);
    expect(json).toHaveBeenCalledWith({ success: true, data: { created: true }, message: 'Created' });
  });

  it('writes the standard error envelope', () => {
    const { res, status, json } = mockResponse();
    sendFailure(res, 400, 'VALIDATION_ERROR', 'Bad request', [{ field: 'email', message: 'Invalid' }]);
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Bad request',
        details: [{ field: 'email', message: 'Invalid' }],
      },
    });
  });
});
