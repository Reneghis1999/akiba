const number = new Intl.NumberFormat("fr-FR");

export const formatCount = (n: number) => number.format(n);

/** plural(1, "client") → "1 client"; plural(3, "client") → "3 clients" */
export const plural = (n: number, one: string, many = `${one}s`) => `${number.format(n)}\u00a0${n > 1 ? many : one}`;
