import {
  parseExpensesCsv,
  parseShiftsCsv,
  parseTripsCsv,
  type ImportResult
} from '@gigflow/core';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import { requireUser } from '../app';
import { expenses, shifts, trips } from '../db/schema';

const params = z.object({ kind: z.enum(['shifts', 'expenses', 'trips']) });
const body = z.object({
  csv: z.string().min(1, 'The file is empty.').max(2_000_000)
});
const BATCH = 500;

/** Saves rows in batches; the caller wraps this in a transaction. */
async function inBatches<T>(
  rows: T[],
  insert: (batch: T[]) => Promise<unknown>
) {
  for (let i = 0; i < rows.length; i += BATCH) {
    await insert(rows.slice(i, i + BATCH));
  }
}

/** Sends the 400 for an invalid file; returns null when the rows are usable. */
function rejectInvalid<T>(reply: FastifyReply, parsed: ImportResult<T>) {
  if (parsed.errors.length) {
    const count = parsed.errors.length;
    return reply.status(400).send({
      error: 'import_errors',
      message: `Nothing was imported. Fix ${count === 1 ? 'this row' : `these ${count} rows`} and try again.`,
      errors: parsed.errors.slice(0, 50)
    });
  }
  if (parsed.rows.length === 0) {
    return reply.status(400).send({
      error: 'import_errors',
      message: 'The file has no rows to import.',
      errors: []
    });
  }
  return null;
}

/**
 * POST /api/import/:kind with { csv }: all-or-nothing import of a GigFlow
 * CSV. Any invalid row means nothing is saved and every error is returned
 * with its line number. Valid files are saved in one transaction.
 */
export async function importRoutes(app: FastifyInstance) {
  app.post(
    '/api/import/:kind',
    {
      bodyLimit: 2_100_000,
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } }
    },
    async (request, reply) => {
      const user = requireUser(request.user);
      const { kind } = params.parse(request.params);
      const { csv } = body.parse(request.body);
      const own = <T extends object>(rows: T[]) =>
        rows.map((r) => ({ ...r, userId: user.id }));

      let imported: number;
      if (kind === 'shifts') {
        const parsed = parseShiftsCsv(csv);
        if (rejectInvalid(reply, parsed)) return reply;
        await app.db.transaction((tx) =>
          inBatches(parsed.rows, (b) => tx.insert(shifts).values(own(b)))
        );
        imported = parsed.rows.length;
      } else if (kind === 'expenses') {
        const parsed = parseExpensesCsv(csv);
        if (rejectInvalid(reply, parsed)) return reply;
        await app.db.transaction((tx) =>
          inBatches(parsed.rows, (b) => tx.insert(expenses).values(own(b)))
        );
        imported = parsed.rows.length;
      } else {
        const parsed = parseTripsCsv(csv);
        if (rejectInvalid(reply, parsed)) return reply;
        await app.db.transaction((tx) =>
          inBatches(parsed.rows, (b) => tx.insert(trips).values(own(b)))
        );
        imported = parsed.rows.length;
      }
      return reply.status(201).send({ imported });
    }
  );
}
