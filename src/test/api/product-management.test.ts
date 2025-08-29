import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getProducts, POST as createProduct } from '@/app/api/sites/[siteId]/products/route';
import { GET as getProduct, PATCH as updateProduct, DELETE as deleteProduct } from '@/app/api/sites/[siteId]/products/[productId]/route';
import { POST as bulkAction } from '@/app/api/sites/[siteId]/products/bulk/route';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';

// Mock dependencies
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: {
      findFirst: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
    orderItem: {
      count: vi.fn(),
      groupBy: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

const mockSession = {
  user: {
    id: 'user-1',
    email: 'test@example.com',
  },
};

const mockSite = {
  id: 'site-1',
  ownerId: 'user-1',
  name: 'Test Site',
};

const mockProduct = {
  id: 'product-1',
  siteId: 'site-1',
  title: '테스트 상품',
  price: 10000,
  imageUrl: 'https://example.com/image.jpg',
  category: '의류',
  tags: ['테스트', '상품'],
  stock: 100,
  lowStockAlert: 10,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('Product Management API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (getServerSession as any).mockResolvedValue(mockSession);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/sites/[siteId]/products', () => {
    it('should return paginated products list', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.product.findMany as any).mockResolvedValue([mockProduct]);
      (prisma.product.count as any).mockResolvedValue(1);

      const request = new NextRequest('http://localhost/api/sites/site-1/products?page=1&limit=20');
      const response = await getProducts(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.products).toHaveLength(1);
      expect(data.pagination).toMatchObject({
        page: 1,
        limit: 20,
        totalCount: 1,
        totalPages: 1,
      });
    });

    it('should filter products by search query', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.product.findMany as any).mockResolvedValue([mockProduct]);
      (prisma.product.count as any).mockResolvedValue(1);

      const request = new NextRequest('http://localhost/api/sites/site-1/products?search=테스트');
      const response = await getProducts(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.filters.search).toBe('테스트');
      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              { title: { contains: '테스트', mode: 'insensitive' } },
            ]),
          }),
        })
      );
    });

    it('should return 401 for unauthenticated user', async () => {
      (getServerSession as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/products');
      const response = await getProducts(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('인증이 필요합니다');
    });
  });

  describe('POST /api/sites/[siteId]/products', () => {
    const validProductData = {
      title: '새 상품',
      price: 15000,
      imageUrl: 'https://example.com/new-image.jpg',
      category: '전자제품',
      tags: ['새상품', '전자제품'],
      stock: 50,
      lowStockAlert: 5,
      isActive: true,
    };

    it('should create new product successfully', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.product.create as any).mockResolvedValue({
        ...mockProduct,
        ...validProductData,
        id: 'product-2',
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/products', {
        method: 'POST',
        body: JSON.stringify(validProductData),
      });

      const response = await createProduct(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data.product.title).toBe('새 상품');
      expect(data.product.price).toBe(15000);
    });

    it('should return 400 for invalid product data', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);

      const invalidData = {
        ...validProductData,
        price: -100, // 잘못된 가격
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/products', {
        method: 'POST',
        body: JSON.stringify(invalidData),
      });

      const response = await createProduct(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('입력 데이터가 올바르지 않습니다');
    });
  });

  describe('GET /api/sites/[siteId]/products/[productId]', () => {
    it('should return single product', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.product.findFirst as any).mockResolvedValue(mockProduct);

      const request = new NextRequest('http://localhost/api/sites/site-1/products/product-1');
      const response = await getProduct(request, {
        params: { siteId: 'site-1', productId: 'product-1' },
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.product.id).toBe('product-1');
      expect(data.product.title).toBe('테스트 상품');
    });

    it('should return 404 for non-existent product', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.product.findFirst as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/products/product-1');
      const response = await getProduct(request, {
        params: { siteId: 'site-1', productId: 'product-1' },
      });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('상품을 찾을 수 없습니다');
    });
  });

  describe('PATCH /api/sites/[siteId]/products/[productId]', () => {
    it('should update product successfully', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.product.findFirst as any).mockResolvedValue(mockProduct);
      (prisma.product.update as any).mockResolvedValue({
        ...mockProduct,
        title: '수정된 상품',
        price: 20000,
      });

      const updateData = { title: '수정된 상품', price: 20000 };
      const request = new NextRequest('http://localhost/api/sites/site-1/products/product-1', {
        method: 'PATCH',
        body: JSON.stringify(updateData),
      });

      const response = await updateProduct(request, {
        params: { siteId: 'site-1', productId: 'product-1' },
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.product.title).toBe('수정된 상품');
      expect(data.product.price).toBe(20000);
    });
  });

  describe('DELETE /api/sites/[siteId]/products/[productId]', () => {
    it('should delete product without orders', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.product.findFirst as any).mockResolvedValue(mockProduct);
      (prisma.orderItem.count as any).mockResolvedValue(0);
      (prisma.product.delete as any).mockResolvedValue(mockProduct);

      const request = new NextRequest('http://localhost/api/sites/site-1/products/product-1', {
        method: 'DELETE',
      });

      const response = await deleteProduct(request, {
        params: { siteId: 'site-1', productId: 'product-1' },
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toBe('상품이 삭제되었습니다');
    });

    it('should deactivate product with orders', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.product.findFirst as any).mockResolvedValue(mockProduct);
      (prisma.orderItem.count as any).mockResolvedValue(1);
      (prisma.product.update as any).mockResolvedValue({
        ...mockProduct,
        isActive: false,
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/products/product-1', {
        method: 'DELETE',
      });

      const response = await deleteProduct(request, {
        params: { siteId: 'site-1', productId: 'product-1' },
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toBe('주문 이력이 있는 상품은 비활성화되었습니다');
    });
  });

  describe('POST /api/sites/[siteId]/products/bulk', () => {
    it('should create multiple products', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      
      const mockTransaction = vi.fn().mockImplementation(async (callback) => {
        return await callback({
          product: {
            create: vi.fn().mockResolvedValue(mockProduct),
          },
        });
      });
      (prisma.$transaction as any).mockImplementation(mockTransaction);

      const bulkCreateData = {
        products: [
          {
            title: '상품 1',
            price: 10000,
            category: '의류',
            stock: 100,
          },
          {
            title: '상품 2',
            price: 20000,
            category: '전자제품',
            stock: 50,
          },
        ],
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/products/bulk', {
        method: 'POST',
        body: JSON.stringify(bulkCreateData),
      });

      const response = await bulkAction(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data.message).toContain('2개의 상품이 생성되었습니다');
    });

    it('should perform bulk activation', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.product.findMany as any).mockResolvedValue([
        { id: 'product-1' },
        { id: 'product-2' },
      ]);
      (prisma.product.updateMany as any).mockResolvedValue({ count: 2 });

      const bulkActionData = {
        action: 'activate',
        productIds: ['product-1', 'product-2'],
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/products/bulk', {
        method: 'POST',
        body: JSON.stringify(bulkActionData),
      });

      const response = await bulkAction(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toBe('2개의 상품이 활성화되었습니다');
    });

    it('should perform bulk delete with order consideration', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.product.findMany as any).mockResolvedValue([
        { id: 'product-1' },
        { id: 'product-2' },
      ]);
      (prisma.orderItem.groupBy as any).mockResolvedValue([
        { productId: 'product-1', _count: 1 },
      ]);

      const mockTransaction = vi.fn().mockImplementation(async (callback) => {
        return await callback({
          product: {
            deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
            updateMany: vi.fn().mockResolvedValue({ count: 1 }),
          },
        });
      });
      (prisma.$transaction as any).mockImplementation(mockTransaction);

      const bulkActionData = {
        action: 'delete',
        productIds: ['product-1', 'product-2'],
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/products/bulk', {
        method: 'POST',
        body: JSON.stringify(bulkActionData),
      });

      const response = await bulkAction(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toContain('1개 상품이 삭제되고, 1개 상품이 비활성화되었습니다');
    });
  });
});