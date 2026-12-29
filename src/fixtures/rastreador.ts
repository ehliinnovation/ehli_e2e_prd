/** `inativado` cobre recursos que o sistema não apaga de fato. */
export type Desfecho = 'removido' | 'inativado';

interface Recurso {
  tipo: string;
  id: string;
  limpar: () => Promise<Desfecho>;
}

export interface RegistroLimpeza {
  tipo: string;
  id: string;
  desfecho: Desfecho | 'residuo';
  erro?: string;
}

export class Rastreador {
  private readonly recursos: Recurso[] = [];

  /** Registrar logo após a criação. A ordem de registro define a dependência: pais primeiro. */
  registrar(tipo: string, id: string, limpar: () => Promise<Desfecho>): void {
    this.recursos.push({ tipo, id, limpar });
  }

  /** Limpa por ID na ordem inversa. Uma falha não interrompe a limpeza dos demais. */
  async limparTudo(): Promise<RegistroLimpeza[]> {
    const relatorio: RegistroLimpeza[] = [];

    for (const { tipo, id, limpar } of this.recursos.splice(0).reverse()) {
      try {
        relatorio.push({ tipo, id, desfecho: await limpar() });
      } catch (erro) {
        relatorio.push({ tipo, id, desfecho: 'residuo', erro: String(erro) });
      }
    }

    return relatorio;
  }
}
