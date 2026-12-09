import { Schema, model, type HydratedDocument } from 'mongoose';

export const USER_ROLES = ['FOUNDER', 'HOST', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ACCOUNT_STATUSES = ['ACTIVE', 'SUSPENDED'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface UserFields {
  fullName: string;
  email: string;
  /** bcrypt hash. Never selected by default; never serialized. */
  passwordHash: string;
  role: UserRole;
  status: AccountStatus;
  /** Incremented on logout / role change to invalidate all previously issued tokens. */
  tokenVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserFields>(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [EMAIL_PATTERN, 'Invalid email address'],
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, required: true, default: 'FOUNDER' },
    status: { type: String, enum: ACCOUNT_STATUSES, required: true, default: 'ACTIVE' },
    tokenVersion: { type: Number, required: true, default: 0, min: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      // Safety net: even if a document is serialized directly, the hash is removed.
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.passwordHash;
        delete ret.tokenVersion;
        delete ret.__v;
        return ret;
      },
    },
  },
);

// Emails are lowercased before saving, so this unique index is effectively case-insensitive.
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1, createdAt: -1 });

export const User = model<UserFields>('User', userSchema);
export type UserDocument = HydratedDocument<UserFields>;
