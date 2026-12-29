import { runId } from '../support/runId.ts';

let sequencia = 0;

/** E2E-<runId>-<cenário>-<seq>. Serve para identificar registros, nunca para apagar em massa. */
export function nomeE2E(cenario: string): string {
  sequencia += 1;
  return `E2E-${runId}-${cenario}-${sequencia}`;
}
