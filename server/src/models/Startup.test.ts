import { Types, type Error } from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestDatabase } from '../test/testDatabase.js';
import { Startup } from './Startup.js';

let db: Awaited<ReturnType<typeof startTestDatabase>>;
beforeAll(async () => {
  db = await startTestDatabase();
});
afterAll(async () => {
  await db.stop();
});

const base = { founder: new Types.ObjectId(), name: 'Acme Farms', confirmedAt: new Date() };

async function errorPaths(doc: InstanceType<typeof Startup>): Promise<string[]> {
  const err = (await doc.validate().catch((e: unknown) => e)) as Error.ValidationError | undefined;
  return Object.keys(err?.errors ?? {});
}

describe('Startup model', () => {
  it('saves a minimal confirmed profile with safe defaults', async () => {
    const startup = await Startup.create(base);
    expect(startup.profileStatus).toBe('INCOMPLETE');
    expect(startup.source).toBe('MANUAL');
    expect(startup.pitchDeck).toBeNull();
    expect(startup.fundingRequirementRupees).toBeNull();
    expect(startup.createdAt).toBeInstanceOf(Date);
  });

  it('requires founder, name and confirmation time', async () => {
    expect(await errorPaths(new Startup({}))).toEqual(
      expect.arrayContaining(['founder', 'name', 'confirmedAt']),
    );
  });

  it('enforces text limits and enums', async () => {
    const paths = await errorPaths(
      new Startup({
        ...base,
        name: 'A',
        tagline: 'x'.repeat(161),
        stage: 'UNICORN',
        profitabilityStatus: 'RICH',
      }),
    );
    expect(paths).toEqual(expect.arrayContaining(['name', 'tagline', 'stage', 'profitabilityStatus']));
  });

  it('only accepts whole, non-negative rupee amounts', async () => {
    const paths = await errorPaths(
      new Startup({ ...base, currentRevenueRupees: 10.5, monthlyExpensesRupees: -1 }),
    );
    expect(paths).toEqual(expect.arrayContaining(['currentRevenueRupees', 'monthlyExpensesRupees']));
  });

  it('does not allow the founder to be changed after creation', async () => {
    const startup = await Startup.create(base);
    startup.founder = new Types.ObjectId();
    await startup.save();
    const reloaded = await Startup.findById(startup._id);
    expect(reloaded?.founder.equals(base.founder)).toBe(true);
  });
});
