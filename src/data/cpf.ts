import { randomInt } from 'node:crypto';

function digito(base: number[]): number {
  const soma = base.reduce((total, n, i) => total + n * (base.length + 1 - i), 0);
  const resto = (soma * 10) % 11;
  return resto === 10 ? 0 : resto;
}

/** CPF fictício com dígitos verificadores válidos, sem máscara. */
export function gerarCpf(): string {
  const numeros = Array.from({ length: 9 }, () => randomInt(10));
  numeros.push(digito(numeros));
  numeros.push(digito(numeros));
  return numeros.join('');
}
