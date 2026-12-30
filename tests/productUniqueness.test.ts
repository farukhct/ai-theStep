import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS_SEED } from '../src/config/commerceSeed.ts';
import { dedupeProducts, findProductConflict, isDuplicateOfAny } from '../src/utils/productUniqueness.ts';
import type { Product } from '../src/types/index.ts';

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: 'prod-test-1',
    name: 'Test Product Alpha',
    slug: 'test-product-alpha',
    sku: 'TST-001',
    category: 'fashion',
    subcategory: 'Shirts',
    brand: 'TestBrand',
    description: 'A unique product description for testing uniqueness.',
    images: ['/assets/test-alpha.webp'],
    fabric: 'Cotton',
    material: 'Cotton',
    regularPrice: 1000,
    discountedPrice: 800,
    availableQuantity: 10,
    minimumStockLevel: 2,
    status: 'active',
    isFeatured: false,
    isNewArrival: true,
    isBestSeller: false,
    rating: 4.5,
    reviewsCount: 5,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    variants: [
      { id: 'var-t1', sku: 'TST-001-M', size: 'M', color: 'Black', colorHex: '#111827', purchasePrice: 400, regularPrice: 1000, discountedPrice: 800, stock: 10, reservedStock: 0, minStockAlert: 2 }
    ],
    ...overrides
  };
}

describe('Product Catalog Uniqueness & Deduplication', () => {
  it('ensures every seeded product has unique ID, SKU, slug, name, primary image, and variant SKU', () => {
    const { products, removedCount } = dedupeProducts(PRODUCTS_SEED);
    assert.equal(removedCount, 0);
    assert.equal(products.length, PRODUCTS_SEED.length);

    const variantSkus = new Set<string>();
    for (const p of PRODUCTS_SEED) {
      for (const v of p.variants) {
        const key = v.sku.trim().toLowerCase();
        assert.equal(variantSkus.has(key), false, `Duplicate variant SKU found: ${v.sku}`);
        variantSkus.add(key);
      }
    }
  });

  it('deduplicates products sharing ID, SKU, slug, name, or primary image and keeps the active/richest entry', () => {
    const activeCopy = makeProduct({
      id: 'prod-active',
      name: 'Unique Cotton Shirt',
      slug: 'unique-cotton-shirt',
      sku: 'UCS-01',
      status: 'active',
      images: ['/assets/shirt.webp', '/assets/shirt.webp', '/assets/shirt-back.webp'],
      variants: [
        { id: 'v1', sku: 'UCS-01-M', size: 'M', color: 'White', colorHex: '#f8fafc', purchasePrice: 400, regularPrice: 1000, discountedPrice: 800, stock: 5, reservedStock: 0, minStockAlert: 2 },
        { id: 'v1', sku: 'UCS-01-M', size: 'L', color: 'White', colorHex: '#f8fafc', purchasePrice: 400, regularPrice: 1000, discountedPrice: 800, stock: 5, reservedStock: 0, minStockAlert: 2 }
      ]
    });
    const draftDupBySku = makeProduct({
      id: 'prod-dup-sku',
      name: 'Different Name',
      slug: 'different-name',
      sku: ' ucs-01 ',
      status: 'draft',
      images: ['/assets/other-1.webp']
    });
    const dupByName = makeProduct({
      id: 'prod-dup-name',
      name: '  unique   cotton shirt ',
      slug: 'unique-cotton-shirt-2',
      sku: 'UCS-02',
      images: ['/assets/other-2.webp']
    });
    const dupByImage = makeProduct({
      id: 'prod-dup-img',
      name: 'Another Shirt Name',
      slug: 'another-shirt-name',
      sku: 'UCS-03',
      images: ['/assets/shirt.webp']
    });
    const distinct = makeProduct({
      id: 'prod-distinct',
      name: 'Completely Separate Cap',
      slug: 'completely-separate-cap',
      sku: 'CAP-99',
      images: ['/assets/cap.webp']
    });

    const result = dedupeProducts([draftDupBySku, activeCopy, dupByName, dupByImage, distinct]);
    assert.equal(result.removedCount, 3);
    assert.equal(result.products.length, 2);
    assert.deepEqual(result.products.map((p) => p.id), ['prod-active', 'prod-distinct']);
    assert.deepEqual(result.products[0].images, ['/assets/shirt.webp', '/assets/shirt-back.webp']);
    assert.equal(new Set(result.products[0].variants.map((v) => v.sku)).size, 2);
    assert.equal(new Set(result.products[0].variants.map((v) => v.id)).size, 2);
  });

  it('detects conflicts on SKU, slug, name, and variant SKU while ignoring the product being edited', () => {
    const existing = [
      makeProduct({ id: 'prod-a', name: 'Classic Shirt', slug: 'classic-shirt', sku: 'CS-100' })
    ];

    assert.equal(findProductConflict(existing, { sku: 'cs-100' })?.field, 'sku');
    assert.equal(findProductConflict(existing, { slug: 'CLASSIC-SHIRT' })?.field, 'slug');
    assert.equal(findProductConflict(existing, { name: '  classic shirt  ' })?.field, 'name');
    assert.equal(
      findProductConflict(existing, {
        variants: [{ id: 'vx', sku: 'tst-001-m', size: 'L', color: 'Black', colorHex: '#111827', purchasePrice: 1, regularPrice: 2, discountedPrice: 2, stock: 1, reservedStock: 0, minStockAlert: 1 }]
      })?.field,
      'variantSku'
    );
    assert.equal(findProductConflict(existing, { sku: 'CS-100', name: 'Classic Shirt' }, 'prod-a'), null);
    assert.equal(isDuplicateOfAny(existing, makeProduct({ id: 'prod-new', sku: 'NEW', slug: 'new', name: 'New', images: ['/assets/test-alpha.webp'] })), true);
  });
});
