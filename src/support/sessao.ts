import { fileURLToPath } from 'node:url';

/** Sessão salva por perfil (spec §4.5). Hoje só existe o admin. */
export const sessaoAdmin = fileURLToPath(new URL('../../playwright/.auth/admin.json', import.meta.url));
