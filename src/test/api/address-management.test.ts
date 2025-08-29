import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getAddresses, POST as createAddress } from '@/app/api/sites/[siteId]/addresses/route';
import { PATCH as updateAddress, DELETE as deleteAddress } from '@/app/api/sites/[siteId]/addresses/[addressId]/route';
import { PATCH as setDefaultAddress } from '@/app/api/sites/[siteId]/addresses/[addressId]/set-default/route';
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
    address: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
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

const mockAddress = {
  id: 'address-1',
  siteId: 'site-1',
  type: 'SHIPPING',
  name: '본사',
  address: '서울시 강남구 테헤란로 123',
  detailAddress: '456호',
  postalCode: '12345',
  phone: '010-1234-5678',
  isDefault: true,
  createdAt: new Date(),
};

describe('Address Management API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (getServerSession as any).mockResolvedValue(mockSession);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/sites/[siteId]/addresses', () => {
    it('should return addresses for authorized user', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.address.findMany as any).mockResolvedValue([mockAddress]);

      const request = new NextRequest('http://localhost/api/sites/site-1/addresses');
      const response = await getAddresses(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.addresses).toHaveLength(1);
      expect(data.addresses[0]).toMatchObject({
        id: 'address-1',
        type: 'SHIPPING',
        name: '본사',
      });
    });

    it('should return 401 for unauthenticated user', async () => {
      (getServerSession as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/addresses');
      const response = await getAddresses(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('인증이 필요합니다');
    });

    it('should return 404 for unauthorized site access', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/addresses');
      const response = await getAddresses(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('사이트를 찾을 수 없거나 권한이 없습니다');
    });
  });

  describe('POST /api/sites/[siteId]/addresses', () => {
    const validAddressData = {
      type: 'SHIPPING',
      name: '본사',
      address: '서울시 강남구 테헤란로 123',
      detailAddress: '456호',
      postalCode: '12345',
      phone: '010-1234-5678',
      isDefault: true,
    };

    it('should create new address successfully', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.address.updateMany as any).mockResolvedValue({ count: 0 });
      (prisma.address.create as any).mockResolvedValue(mockAddress);

      const request = new NextRequest('http://localhost/api/sites/site-1/addresses', {
        method: 'POST',
        body: JSON.stringify(validAddressData),
      });

      const response = await createAddress(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data.address).toMatchObject({
        id: 'address-1',
        type: 'SHIPPING',
        name: '본사',
      });
    });

    it('should return 400 for invalid data', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);

      const invalidData = {
        ...validAddressData,
        postalCode: 'invalid', // 잘못된 우편번호
      };

      const request = new NextRequest('http://localhost/api/sites/site-1/addresses', {
        method: 'POST',
        body: JSON.stringify(invalidData),
      });

      const response = await createAddress(request, { params: { siteId: 'site-1' } });
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('입력 데이터가 올바르지 않습니다');
    });

    it('should unset existing default when creating new default address', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.address.updateMany as any).mockResolvedValue({ count: 1 });
      (prisma.address.create as any).mockResolvedValue(mockAddress);

      const request = new NextRequest('http://localhost/api/sites/site-1/addresses', {
        method: 'POST',
        body: JSON.stringify(validAddressData),
      });

      await createAddress(request, { params: { siteId: 'site-1' } });

      expect(prisma.address.updateMany).toHaveBeenCalledWith({
        where: {
          siteId: 'site-1',
          type: 'SHIPPING',
          isDefault: true,
        },
        data: { isDefault: false },
      });
    });
  });

  describe('PATCH /api/sites/[siteId]/addresses/[addressId]', () => {
    it('should update address successfully', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.address.findFirst as any).mockResolvedValue(mockAddress);
      (prisma.address.update as any).mockResolvedValue({
        ...mockAddress,
        name: '새로운 이름',
      });

      const updateData = { name: '새로운 이름' };
      const request = new NextRequest('http://localhost/api/sites/site-1/addresses/address-1', {
        method: 'PATCH',
        body: JSON.stringify(updateData),
      });

      const response = await updateAddress(request, {
        params: { siteId: 'site-1', addressId: 'address-1' },
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.address.name).toBe('새로운 이름');
    });

    it('should return 404 for non-existent address', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.address.findFirst as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/addresses/address-1', {
        method: 'PATCH',
        body: JSON.stringify({ name: '새로운 이름' }),
      });

      const response = await updateAddress(request, {
        params: { siteId: 'site-1', addressId: 'address-1' },
      });
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.error).toBe('주소를 찾을 수 없습니다');
    });
  });

  describe('DELETE /api/sites/[siteId]/addresses/[addressId]', () => {
    it('should delete address successfully', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.address.findFirst as any).mockResolvedValue(mockAddress);
      (prisma.address.delete as any).mockResolvedValue(mockAddress);

      const request = new NextRequest('http://localhost/api/sites/site-1/addresses/address-1', {
        method: 'DELETE',
      });

      const response = await deleteAddress(request, {
        params: { siteId: 'site-1', addressId: 'address-1' },
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toBe('주소가 삭제되었습니다');
    });
  });

  describe('PATCH /api/sites/[siteId]/addresses/[addressId]/set-default', () => {
    it('should set address as default successfully', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(mockSite);
      (prisma.address.findFirst as any).mockResolvedValue(mockAddress);
      (prisma.address.findUnique as any).mockResolvedValue({
        ...mockAddress,
        isDefault: true,
      });

      const mockTransaction = vi.fn().mockImplementation(async (callback) => {
        return await callback({
          address: {
            updateMany: vi.fn(),
            update: vi.fn(),
          },
        });
      });
      (prisma.$transaction as any).mockImplementation(mockTransaction);

      const request = new NextRequest('http://localhost/api/sites/site-1/addresses/address-1/set-default', {
        method: 'PATCH',
      });

      const response = await setDefaultAddress(request, {
        params: { siteId: 'site-1', addressId: 'address-1' },
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.address.isDefault).toBe(true);
      expect(mockTransaction).toHaveBeenCalled();
    });
  });
});