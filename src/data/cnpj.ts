import { randomInt } from 'node:crypto';

function digito(base: number[]): number {
  // Pesos do CNPJ: 2 a 9, da direita para a esquerda, repetindo.
  const soma = [...base].reverse().reduce((total, n, i) => total + n * ((i % 8) + 2), 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

/** CNPJ fictício com dígitos verificadores válidos, sem máscara. */
export function gerarCnpj(): string {
  const numeros = [...Array.from({ length: 8 }, () => randomInt(10)), 0, 0, 0, 1];
  numeros.push(digito(numeros));
  numeros.push(digito(numeros));
  return numeros.join('');
}
