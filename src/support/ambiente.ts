import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const arquivoEnv = fileURLToPath(new URL('../../.env', import.meta.url));

// Variáveis já definidas no processo (CI) têm precedência sobre o .env.
if (existsSync(arquivoEnv)) process.loadEnvFile(arquivoEnv);

const HOSTS_LOCAIS = ['localhost', '127.0.0.1', '[::1]'];

function lista(valor: string | undefined): string[] {
  return (valor ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

/** Recusa produção e qualquer host remoto que não tenha sido liberado explicitamente. */
function validar(nome: string, valor: string): string {
  const host = new URL(valor).hostname.toLowerCase();

  if (lista(process.env.E2E_HOSTS_PRODUCAO).includes(host)) {
    throw new Error(`${nome} aponta para host de produção (${host}). Execução recusada.`);
  }

  if (!HOSTS_LOCAIS.includes(host) && !lista(process.env.E2E_HOSTS_PERMITIDOS).includes(host)) {
    throw new Error(`${nome}: host "${host}" não está em E2E_HOSTS_PERMITIDOS. Execução recusada.`);
  }

  return valor.replace(/\/+$/, '');
}

export const ambiente = {
  baseUrl: validar('BASE_URL', process.env.BASE_URL || 'http://localhost:3000'),
  apiUrl: validar('API_URL', process.env.API_URL || 'http://localhost:50397/api'),
};
