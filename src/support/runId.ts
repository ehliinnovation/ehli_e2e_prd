import { randomBytes } from 'node:crypto';

// Definido pelo config e herdado pelos workers: um único runId por execução.
process.env.E2E_RUN_ID ||= `${Date.now().toString(36)}${randomBytes(2).toString('hex')}`;

export const runId = process.env.E2E_RUN_ID;
