import type { PublicUser } from '../lib/publicUser.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by the `authenticate` middleware. */
      authUser?: PublicUser;
    }
  }
}

export {};
