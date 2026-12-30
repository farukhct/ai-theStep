import type { Product } from '../types/index.ts';

function normalizeKey(value: string | undefined | null): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function normalizeImageKey(url: string | undefined | null): string {
  const clean = String(url || '').trim();
  if (!clean) return '';
  return clean.toLowerCase();
}

function scoreProduct(product: Product): number {
  let score = 0;
  if (product.status === 'active') score += 1000;
  else if (product.status === 'draft') score += 500;
  if (Array.isArray(product.images)) score += Math.min(product.images.length, 10) * 10;
  if (Array.isArray(product.variants)) score += Math.min(product.variants.length, 10) * 2;
  if (product.description && product.description.trim().length > 20) score += 5;
  return score;
}

function dedupeProductImages(images: string[] | undefined): string[] {
  if (!Array.isArray(images)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of images) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

function dedupeProductVariants(variants: Product['variants'] | undefined, productSku: string): Product['variants'] {
  if (!Array.isArray(variants)) return [];
  const seenIds = new Set<string>();
  const seenSkus = new Set<string>();
  const out: Product['variants'] = [];

  for (let idx = 0; idx < variants.length; idx++) {
    const v = variants[idx];
    const baseId = String(v.id || `var-${idx + 1}`).trim();
    let uniqueId = baseId;
    let idSuffix = 2;
    while (seenIds.has(uniqueId)) {
      uniqueId = `${baseId}-${idSuffix++}`;
    }
    seenIds.add(uniqueId);

    const baseSku = String(v.sku || `${productSku || 'SKU'}-${v.size || idx + 1}`).trim();
    let uniqueSku = baseSku;
    let skuSuffix = 2;
    while (seenSkus.has(uniqueSku.toLowerCase())) {
      uniqueSku = `${baseSku}-${skuSuffix++}`;
    }
    seenSkus.add(uniqueSku.toLowerCase());

    out.push({
      ...v,
      id: uniqueId,
      sku: uniqueSku
    });
  }
  return out;
}

export interface ProductConflict {
  field: 'sku' | 'slug' | 'name' | 'variantSku';
  value: string;
  existingProductId: string;
  existingProductName: string;
}

export function normalizeProductEntry(product: Product): Product {
  return {
    ...product,
    images: dedupeProductImages(product.images),
    variants: dedupeProductVariants(product.variants, product.sku)
  };
}

/**
 * Deduplicates a list of products by ID, normalized SKU, normalized slug,
 * normalized name, and primary image (when non-empty).
 * Keeps the highest-scoring (active, richer gallery/variants, most recently updated) copy.
 */
export function dedupeProducts(products: Product[]): {
  products: Product[];
  removedCount: number;
  removedIds: string[];
} {
  if (!Array.isArray(products) || products.length === 0) {
    return { products: [], removedCount: 0, removedIds: [] };
  }

  // Sort candidates descending by quality score then updatedAt so the best copy wins,
  // while tracking original index to preserve catalog ordering for kept entries.
  const indexed = products.map((raw, index) => ({
    index,
    product: normalizeProductEntry(raw),
    score: scoreProduct(raw),
    updatedTs: Date.parse(raw.updatedAt || raw.createdAt || '') || 0
  }));

  const ranked = [...indexed].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.updatedTs !== a.updatedTs) return b.updatedTs - a.updatedTs;
    return a.index - b.index;
  });

  const seenIds = new Set<string>();
  const seenSkus = new Set<string>();
  const seenSlugs = new Set<string>();
  const seenNames = new Set<string>();
  const seenPrimaryImages = new Set<string>();

  const keptByIndex = new Map<number, Product>();
  const removedIds: string[] = [];

  for (const entry of ranked) {
    const p = entry.product;
    const idKey = normalizeKey(p.id);
    const skuKey = normalizeKey(p.sku);
    const slugKey = normalizeKey(p.slug);
    const nameKey = normalizeKey(p.name);
    const primaryImgKey = normalizeImageKey(p.images?.[0]);

    const isDup =
      (idKey && seenIds.has(idKey)) ||
      (skuKey && seenSkus.has(skuKey)) ||
      (slugKey && seenSlugs.has(slugKey)) ||
      (nameKey && seenNames.has(nameKey)) ||
      (primaryImgKey && seenPrimaryImages.has(primaryImgKey));

    if (isDup) {
      removedIds.push(p.id);
      continue;
    }

    if (idKey) seenIds.add(idKey);
    if (skuKey) seenSkus.add(skuKey);
    if (slugKey) seenSlugs.add(slugKey);
    if (nameKey) seenNames.add(nameKey);
    if (primaryImgKey) seenPrimaryImages.add(primaryImgKey);
    keptByIndex.set(entry.index, p);
  }

  const deduped = indexed
    .filter((entry) => keptByIndex.has(entry.index))
    .map((entry) => keptByIndex.get(entry.index)!);

  return {
    products: deduped,
    removedCount: removedIds.length,
    removedIds
  };
}

/**
 * Checks if a candidate product conflicts with any existing product on SKU, slug, name,
 * or variant SKU. Ignores `ignoreId` so editing an existing product doesn't conflict with itself.
 */
export function findProductConflict(
  existing: Product[],
  candidate: Partial<Product>,
  ignoreId?: string
): ProductConflict | null {
  const candSku = normalizeKey(candidate.sku);
  const candSlug = normalizeKey(candidate.slug);
  const candName = normalizeKey(candidate.name);
  const candVariantSkus = new Set(
    (Array.isArray(candidate.variants) ? candidate.variants : [])
      .map((v) => normalizeKey(v.sku))
      .filter(Boolean)
  );

  for (const prod of existing) {
    if (ignoreId && prod.id === ignoreId) continue;

    if (candSku && normalizeKey(prod.sku) === candSku) {
      return { field: 'sku', value: String(candidate.sku), existingProductId: prod.id, existingProductName: prod.name };
    }
    if (candSlug && normalizeKey(prod.slug) === candSlug) {
      return { field: 'slug', value: String(candidate.slug), existingProductId: prod.id, existingProductName: prod.name };
    }
    if (candName && normalizeKey(prod.name) === candName) {
      return { field: 'name', value: String(candidate.name), existingProductId: prod.id, existingProductName: prod.name };
    }
    if (candVariantSkus.size > 0 && Array.isArray(prod.variants)) {
      for (const v of prod.variants) {
        const vKey = normalizeKey(v.sku);
        if (vKey && candVariantSkus.has(vKey)) {
          return { field: 'variantSku', value: v.sku, existingProductId: prod.id, existingProductName: prod.name };
        }
      }
    }
  }

  return null;
}

export function isDuplicateOfAny(existing: Product[], candidate: Product): boolean {
  const candId = normalizeKey(candidate.id);
  const candSku = normalizeKey(candidate.sku);
  const candSlug = normalizeKey(candidate.slug);
  const candName = normalizeKey(candidate.name);
  const candImg = normalizeImageKey(candidate.images?.[0]);

  return existing.some((p) => {
    if (candId && normalizeKey(p.id) === candId) return true;
    if (candSku && normalizeKey(p.sku) === candSku) return true;
    if (candSlug && normalizeKey(p.slug) === candSlug) return true;
    if (candName && normalizeKey(p.name) === candName) return true;
    if (candImg && normalizeImageKey(p.images?.[0]) === candImg) return true;
    return false;
  });
}
