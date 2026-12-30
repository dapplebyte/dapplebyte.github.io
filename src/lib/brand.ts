import type { Product } from './content';

/** CSS custom properties that give an element a product's accent colours. */
export function productStyle(product: Pick<Product, 'accent'> | undefined): string | undefined {
  const accent = product?.accent;
  if (!accent) return undefined;
  return `--product:${accent.bright};--product-ink:${accent.ink};--product-solid:${accent.solid}`;
}
