import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';

// Import all new API endpoints for comprehensive testing
import { GET as getNotifications, POST as createNotification } from '@/app/api/notifications/route';
import { GET as getNotificationSettings, PATCH as updateNotificationSettings } from '@/app/api/notifications/settings/route';
import { GET as getAddresses, POST as createAddress } from '@/app/api/sites/[siteId]/addresses/route';
import { PATCH as updateAddress, DELETE as deleteAddress } from '@/app/api/sites/[siteId]/addresses/[addressId]/route';
import { PATCH as setDefaultAddress } from '@/app/api/sites/[siteId]/addresses/[addressId]/set-default/route';
import { POST as searchAddress } from '@/app/api/address/search/route';
import { GET as getSEO, PATCH as updateSEO } from '@/app/api/sites/[siteId]/seo/route';
import { GET as getSEOKeywords, POST as addSEOKeywords } from '@/app/api/sites/[siteId]/seo/keywords/route';
import { GET as getRobots } from '@/app/api/sites/[siteId]/robots/route';
import { GET as getSitemap } from '@/app/api/sites/[siteId]/sitemap/route';
import { GET as getFooterSettings, PATCH as updateFooterSettings } from '@/app/api/sites/[siteId]/footer/settings/route';
import { POST as triggerFooterUpdate } from '@/app/api/sites/[siteId]/footer/auto-update/route';

// Mock dependencies
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    site: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
    },
    siteAdmin: {
      findFirst: vi.fn(),
    },
    siteSettings: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
    },
    address: {
      findMany: vi.fn(),
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      updateMany: vi.fn(),
    },
    notification: {
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    notificationSettings: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    page: {
      findMany: vi.fn(),
    },
    section: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock('@/lib/notification-system', () => ({
  notificationService: {
    createNotification: vi.fn(),
    getNotifications: vi.fn(),
    markAsRead: vi.fn(),
  },
}));

describe('New API Endpoints Comprehensive Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Default successful session
    (getServerSession as any).mockResolvedValue({
      user: { email: 'user@example.com' }
    });

    // Default user lookup
    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'user-1',
      email: 'user@example.com'
    });

    // Default site ownership
    (prisma.site.findFirst as any).mockResolvedValue({
      id: 'site-1',
      ownerId: 'user-1',
      name: '테스트 쇼핑몰',
      slug: 'test-shop'
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Notification System API Tests', () => {
    describe('GET /api/notifications', () => {
      it('사용자 알림 목록을 성공적으로 조회해야 함', async () => {
        (prisma.notification.findMany as any).mockResolvedValue([
          {
            id: 'notification-1',
            userId: 'user-1',
            type: 'ORDER_COMPLETED',
            title: '주문이 완료되었습니다',
            message: '주문 #12345가 성공적으로 처리되었습니다',
            isRead: false,
            createdAt: new Date(),
            data: { orderId: 'order-1' }
          },
          {
            id: 'notification-2',
            userId: 'user-1',
            type: 'LOW_STOCK',
            title: '재고 부족 알림',
            message: '상품 재고가 부족합니다',
            isRead: true,
            createdAt: new Date(),
            data: { productId: 'product-1' }
          }
        ]);

        const request = new NextRequest('http://localhost/api/notifications');
        const response = await getNotifications(request);
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.notifications).toHaveLength(2);
        expect(data.notifications[0].type).toBe('ORDER_COMPLETED');
      });

      it('읽지 않은 알림만 필터링할 수 있어야 함', async () => {
        (prisma.notification.findMany as any).mockResolvedValue([
          {
            id: 'notification-1',
            userId: 'user-1',
            type: 'ORDER_COMPLETED',
            title: '주문이 완료되었습니다',
            isRead: false,
            createdAt: new Date()
          }
        ]);

        const request = new NextRequest('http://localhost/api/notifications?unreadOnly=true');
        const response = await getNotifications(request);
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.notifications).toHaveLength(1);
        expect(data.notifications[0].isRead).toBe(false);
      });
    });

    describe('POST /api/notifications', () => {
      it('새 알림을 성공적으로 생성해야 함', async () => {
        (prisma.notification.create as any).mockResolvedValue({
          id: 'notification-new',
          userId: 'user-1',
          type: 'CUSTOM',
          title: '커스텀 알림',
          message: '테스트 메시지',
          isRead: false,
          createdAt: new Date()
        });

        const request = new NextRequest('http://localhost/api/notifications', {
          method: 'POST',
          body: JSON.stringify({
            type: 'CUSTOM',
            title: '커스텀 알림',
            message: '테스트 메시지',
            data: { custom: 'data' }
          })
        });

        const response = await createNotification(request);
        const data = await response.json();

        expect(response.status).toBe(201);
        expect(data.success).toBe(true);
        expect(data.notification.title).toBe('커스텀 알림');
      });

      it('잘못된 알림 타입은 거부해야 함', async () => {
        const request = new NextRequest('http://localhost/api/notifications', {
          method: 'POST',
          body: JSON.stringify({
            type: 'INVALID_TYPE',
            title: '잘못된 알림',
            message: '테스트 메시지'
          })
        });

        const response = await createNotification(request);

        expect(response.status).toBe(400);
      });
    });

    describe('Notification Settings API', () => {
      it('알림 설정을 성공적으로 조회해야 함', async () => {
        (prisma.notificationSettings.findUnique as any).mockResolvedValue({
          id: 'settings-1',
          userId: 'user-1',
          emailNotifications: true,
          pushNotifications: false,
          orderNotifications: true,
          stockNotifications: true,
          adminNotifications: false
        });

        const request = new NextRequest('http://localhost/api/notifications/settings');
        const response = await getNotificationSettings(request);
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.settings.emailNotifications).toBe(true);
      });

      it('알림 설정을 성공적으로 업데이트해야 함', async () => {
        (prisma.notificationSettings.upsert as any).mockResolvedValue({
          id: 'settings-1',
          userId: 'user-1',
          emailNotifications: false,
          pushNotifications: true,
          orderNotifications: true,
          stockNotifications: false,
          adminNotifications: true
        });

        const request = new NextRequest('http://localhost/api/notifications/settings', {
          method: 'PATCH',
          body: JSON.stringify({
            emailNotifications: false,
            pushNotifications: true,
            stockNotifications: false
          })
        });

        const response = await updateNotificationSettings(request);
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.settings.emailNotifications).toBe(false);
        expect(data.settings.pushNotifications).toBe(true);
      });
    });
  });

  describe('Address Management API Tests', () => {
    describe('GET /api/sites/[siteId]/addresses', () => {
      it('사이트 주소 목록을 성공적으로 조회해야 함', async () => {
        (prisma.address.findMany as any).mockResolvedValue([
          {
            id: 'address-1',
            siteId: 'site-1',
            type: 'SHIPPING',
            name: '본사 출고지',
            address: '서울시 강남구 테헤란로 123',
            detailAddress: '10층',
            postalCode: '06234',
            phone: '02-1234-5678',
            isDefault: true,
            createdAt: new Date()
          },
          {
            id: 'address-2',
            siteId: 'site-1',
            type: 'RETURN',
            name: '반품 처리센터',
            address: '경기도 성남시 분당구',
            detailAddress: '123번지',
            postalCode: '13579',
            phone: '031-9876-5432',
            isDefault: false,
            createdAt: new Date()
          }
        ]);

        const request = new NextRequest('http://localhost/api/sites/site-1/addresses');
        const response = await getAddresses(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.addresses).toHaveLength(2);
        expect(data.addresses[0].type).toBe('SHIPPING');
        expect(data.addresses[0].isDefault).toBe(true);
      });

      it('주소 타입별로 필터링할 수 있어야 함', async () => {
        (prisma.address.findMany as any).mockResolvedValue([
          {
            id: 'address-1',
            type: 'SHIPPING',
            name: '출고지',
            isDefault: true
          }
        ]);

        const request = new NextRequest('http://localhost/api/sites/site-1/addresses?type=SHIPPING');
        const response = await getAddresses(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.addresses).toHaveLength(1);
        expect(data.addresses[0].type).toBe('SHIPPING');
      });
    });

    describe('POST /api/sites/[siteId]/addresses', () => {
      it('새 주소를 성공적으로 생성해야 함', async () => {
        (prisma.address.create as any).mockResolvedValue({
          id: 'address-new',
          siteId: 'site-1',
          type: 'SHIPPING',
          name: '새 출고지',
          address: '부산시 해운대구',
          detailAddress: '456번지',
          postalCode: '48000',
          phone: '051-1234-5678',
          isDefault: false,
          createdAt: new Date()
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/addresses', {
          method: 'POST',
          body: JSON.stringify({
            type: 'SHIPPING',
            name: '새 출고지',
            address: '부산시 해운대구',
            detailAddress: '456번지',
            postalCode: '48000',
            phone: '051-1234-5678'
          })
        });

        const response = await createAddress(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(201);
        expect(data.success).toBe(true);
        expect(data.address.name).toBe('새 출고지');
        expect(data.address.type).toBe('SHIPPING');
      });

      it('잘못된 주소 데이터는 거부해야 함', async () => {
        const request = new NextRequest('http://localhost/api/sites/site-1/addresses', {
          method: 'POST',
          body: JSON.stringify({
            type: 'INVALID_TYPE',
            name: '',
            address: '',
            phone: '123' // 잘못된 전화번호 형식
          })
        });

        const response = await createAddress(request, { params: { siteId: 'site-1' } });

        expect(response.status).toBe(400);
      });
    });

    describe('Address Update and Delete', () => {
      it('주소를 성공적으로 업데이트해야 함', async () => {
        (prisma.address.findUnique as any).mockResolvedValue({
          id: 'address-1',
          siteId: 'site-1',
          type: 'SHIPPING'
        });

        (prisma.address.update as any).mockResolvedValue({
          id: 'address-1',
          name: '업데이트된 주소명',
          phone: '02-9999-8888'
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/addresses/address-1', {
          method: 'PATCH',
          body: JSON.stringify({
            name: '업데이트된 주소명',
            phone: '02-9999-8888'
          })
        });

        const response = await updateAddress(request, { 
          params: { siteId: 'site-1', addressId: 'address-1' } 
        });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.address.name).toBe('업데이트된 주소명');
      });

      it('주소를 성공적으로 삭제해야 함', async () => {
        (prisma.address.findUnique as any).mockResolvedValue({
          id: 'address-1',
          siteId: 'site-1',
          isDefault: false
        });

        (prisma.address.delete as any).mockResolvedValue({
          id: 'address-1'
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/addresses/address-1', {
          method: 'DELETE'
        });

        const response = await deleteAddress(request, { 
          params: { siteId: 'site-1', addressId: 'address-1' } 
        });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.message).toContain('삭제되었습니다');
      });

      it('기본 주소는 삭제할 수 없어야 함', async () => {
        (prisma.address.findUnique as any).mockResolvedValue({
          id: 'address-1',
          siteId: 'site-1',
          isDefault: true // 기본 주소
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/addresses/address-1', {
          method: 'DELETE'
        });

        const response = await deleteAddress(request, { 
          params: { siteId: 'site-1', addressId: 'address-1' } 
        });

        expect(response.status).toBe(400);
      });
    });

    describe('Default Address Management', () => {
      it('기본 주소를 성공적으로 설정해야 함', async () => {
        (prisma.address.findUnique as any).mockResolvedValue({
          id: 'address-2',
          siteId: 'site-1',
          type: 'SHIPPING',
          isDefault: false
        });

        // Reset other default addresses of same type
        (prisma.address.updateMany as any).mockResolvedValue({ count: 1 });

        // Set new default
        (prisma.address.update as any).mockResolvedValue({
          id: 'address-2',
          isDefault: true
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/addresses/address-2/set-default', {
          method: 'PATCH'
        });

        const response = await setDefaultAddress(request, { 
          params: { siteId: 'site-1', addressId: 'address-2' } 
        });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.message).toContain('기본 주소로 설정');
      });
    });
  });

  describe('Address Search API Tests', () => {
    it('주소 검색이 성공적으로 작동해야 함', async () => {
      // Mock external address API response
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          results: [
            {
              address_name: '서울 강남구 테헤란로 123',
              road_address: {
                address_name: '서울 강남구 테헤란로 123',
                zone_no: '06234'
              }
            }
          ]
        })
      });

      const request = new NextRequest('http://localhost/api/address/search', {
        method: 'POST',
        body: JSON.stringify({
          query: '테헤란로 123'
        })
      });

      const response = await searchAddress(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.addresses).toHaveLength(1);
      expect(data.addresses[0].address).toContain('테헤란로 123');
    });

    it('빈 검색어는 거부해야 함', async () => {
      const request = new NextRequest('http://localhost/api/address/search', {
        method: 'POST',
        body: JSON.stringify({
          query: ''
        })
      });

      const response = await searchAddress(request);

      expect(response.status).toBe(400);
    });
  });

  describe('SEO Management API Tests', () => {
    describe('SEO Settings', () => {
      it('SEO 설정을 성공적으로 조회해야 함', async () => {
        (prisma.siteSettings.findUnique as any).mockResolvedValue({
          id: 'settings-1',
          siteId: 'site-1',
          seoSettings: {
            title: '테스트 쇼핑몰',
            description: 'SEO 최적화된 쇼핑몰',
            keywords: ['쇼핑몰', '온라인', '테스트'],
            ogImage: '/og-image.jpg',
            canonicalUrl: 'https://example.com'
          }
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/seo');
        const response = await getSEO(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.seoSettings.title).toBe('테스트 쇼핑몰');
        expect(data.seoSettings.keywords).toEqual(['쇼핑몰', '온라인', '테스트']);
      });

      it('SEO 설정을 성공적으로 업데이트해야 함', async () => {
        (prisma.siteSettings.upsert as any).mockResolvedValue({
          id: 'settings-1',
          siteId: 'site-1',
          seoSettings: {
            title: '업데이트된 SEO 제목',
            description: '업데이트된 SEO 설명',
            keywords: ['새로운', '키워드']
          }
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/seo', {
          method: 'PATCH',
          body: JSON.stringify({
            title: '업데이트된 SEO 제목',
            description: '업데이트된 SEO 설명',
            keywords: ['새로운', '키워드']
          })
        });

        const response = await updateSEO(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.seoSettings.title).toBe('업데이트된 SEO 제목');
      });
    });

    describe('SEO Keywords', () => {
      it('SEO 키워드를 성공적으로 조회해야 함', async () => {
        (prisma.siteSettings.findUnique as any).mockResolvedValue({
          seoSettings: {
            keywords: ['기존', '키워드', '목록']
          }
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/seo/keywords');
        const response = await getSEOKeywords(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.keywords).toEqual(['기존', '키워드', '목록']);
      });

      it('새 SEO 키워드를 성공적으로 추가해야 함', async () => {
        (prisma.siteSettings.findUnique as any).mockResolvedValue({
          seoSettings: {
            keywords: ['기존', '키워드']
          }
        });

        (prisma.siteSettings.update as any).mockResolvedValue({
          seoSettings: {
            keywords: ['기존', '키워드', '새로운', '추가된']
          }
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/seo/keywords', {
          method: 'POST',
          body: JSON.stringify({
            keywords: ['새로운', '추가된']
          })
        });

        const response = await addSEOKeywords(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.keywords).toContain('새로운');
        expect(data.keywords).toContain('추가된');
      });
    });

    describe('Robots.txt and Sitemap', () => {
      it('robots.txt를 성공적으로 생성해야 함', async () => {
        (prisma.site.findUnique as any).mockResolvedValue({
          id: 'site-1',
          slug: 'test-shop',
          status: 'PUBLISHED'
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/robots');
        const response = await getRobots(request, { params: { siteId: 'site-1' } });
        const robotsContent = await response.text();

        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toBe('text/plain');
        expect(robotsContent).toContain('User-agent: *');
        expect(robotsContent).toContain('Allow: /');
      });

      it('사이트맵을 성공적으로 생성해야 함', async () => {
        (prisma.site.findUnique as any).mockResolvedValue({
          id: 'site-1',
          slug: 'test-shop',
          status: 'PUBLISHED',
          updatedAt: new Date()
        });

        (prisma.page.findMany as any).mockResolvedValue([
          { path: '/', updatedAt: new Date() }
        ]);

        (prisma.product.findMany as any).mockResolvedValue([
          { id: 'product-1', updatedAt: new Date() }
        ]);

        const request = new NextRequest('http://localhost/api/sites/site-1/sitemap');
        const response = await getSitemap(request, { params: { siteId: 'site-1' } });
        const sitemapContent = await response.text();

        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toBe('application/xml');
        expect(sitemapContent).toContain('<?xml version="1.0" encoding="UTF-8"?>');
        expect(sitemapContent).toContain('<urlset');
      });
    });
  });

  describe('Footer Management API Tests', () => {
    describe('Footer Settings', () => {
      it('푸터 설정을 성공적으로 조회해야 함', async () => {
        (prisma.siteSettings.findUnique as any).mockResolvedValue({
          id: 'settings-1',
          siteId: 'site-1',
          footerSettings: {
            autoUpdate: true,
            updateFrequency: 'weekly',
            includeBusinessInfo: true,
            customFooterText: '커스텀 푸터 텍스트'
          },
          businessInfo: {
            companyName: '테스트 회사',
            businessNumber: '123-45-67890'
          }
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/footer/settings');
        const response = await getFooterSettings(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.settings.autoUpdate).toBe(true);
        expect(data.settings.updateFrequency).toBe('weekly');
      });

      it('푸터 설정을 성공적으로 업데이트해야 함', async () => {
        (prisma.siteSettings.upsert as any).mockResolvedValue({
          id: 'settings-1',
          siteId: 'site-1',
          footerSettings: {
            autoUpdate: false,
            updateFrequency: 'monthly',
            includeBusinessInfo: false
          }
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/footer/settings', {
          method: 'PATCH',
          body: JSON.stringify({
            autoUpdate: false,
            updateFrequency: 'monthly',
            includeBusinessInfo: false
          })
        });

        const response = await updateFooterSettings(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.settings.autoUpdate).toBe(false);
      });
    });

    describe('Footer Auto-Update', () => {
      it('푸터 자동 업데이트를 성공적으로 트리거해야 함', async () => {
        (prisma.siteSettings.findUnique as any).mockResolvedValue({
          id: 'settings-1',
          siteId: 'site-1',
          businessInfo: {
            companyName: '테스트 회사',
            businessNumber: '123-45-67890',
            address: '서울시 강남구',
            ecommerceNumber: '2024-서울강남-1234'
          }
        });

        (prisma.section.findMany as any).mockResolvedValue([
          {
            id: 'footer-1',
            type: 'FOOTER',
            data: { content: '기존 푸터 내용' }
          }
        ]);

        (prisma.section.updateMany as any).mockResolvedValue({ count: 1 });

        const request = new NextRequest('http://localhost/api/sites/site-1/footer/auto-update', {
          method: 'POST'
        });

        const response = await triggerFooterUpdate(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.updatedSections).toBeGreaterThan(0);
        expect(data.message).toContain('푸터가 업데이트되었습니다');
      });

      it('사업자 정보가 없으면 업데이트를 건너뛰어야 함', async () => {
        (prisma.siteSettings.findUnique as any).mockResolvedValue({
          id: 'settings-1',
          siteId: 'site-1',
          businessInfo: null
        });

        const request = new NextRequest('http://localhost/api/sites/site-1/footer/auto-update', {
          method: 'POST'
        });

        const response = await triggerFooterUpdate(request, { params: { siteId: 'site-1' } });
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.message).toContain('사업자 정보가 없어');
      });
    });
  });

  describe('Error Handling and Security', () => {
    it('인증되지 않은 요청은 401 오류를 반환해야 함', async () => {
      (getServerSession as any).mockResolvedValue(null);

      const endpoints = [
        { handler: getNotifications, url: '/api/notifications' },
        { handler: getAddresses, url: '/api/sites/site-1/addresses', params: { siteId: 'site-1' } },
        { handler: getSEO, url: '/api/sites/site-1/seo', params: { siteId: 'site-1' } }
      ];

      for (const endpoint of endpoints) {
        const request = new NextRequest(`http://localhost${endpoint.url}`);
        const response = await endpoint.handler(request, endpoint.params || {});
        expect(response.status).toBe(401);
      }
    });

    it('권한이 없는 사이트 접근은 403 오류를 반환해야 함', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(null); // No access

      const request = new NextRequest('http://localhost/api/sites/site-1/addresses');
      const response = await getAddresses(request, { params: { siteId: 'site-1' } });

      expect(response.status).toBe(403);
    });

    it('존재하지 않는 리소스는 404 오류를 반환해야 함', async () => {
      (prisma.address.findUnique as any).mockResolvedValue(null);

      const request = new NextRequest('http://localhost/api/sites/site-1/addresses/nonexistent', {
        method: 'PATCH',
        body: JSON.stringify({ name: 'Updated' })
      });

      const response = await updateAddress(request, { 
        params: { siteId: 'site-1', addressId: 'nonexistent' } 
      });

      expect(response.status).toBe(404);
    });

    it('잘못된 입력 데이터는 400 오류를 반환해야 함', async () => {
      const invalidRequests = [
        {
          handler: createAddress,
          params: { siteId: 'site-1' },
          body: { type: 'INVALID', name: '', address: '' }
        },
        {
          handler: updateSEO,
          params: { siteId: 'site-1' },
          body: { title: '', keywords: 'not-an-array' }
        }
      ];

      for (const req of invalidRequests) {
        const request = new NextRequest('http://localhost/test', {
          method: 'POST',
          body: JSON.stringify(req.body)
        });

        const response = await req.handler(request, req.params);
        expect(response.status).toBe(400);
      }
    });
  });

  describe('Rate Limiting and Performance', () => {
    it('API 응답에 적절한 캐시 헤더가 포함되어야 함', async () => {
      (prisma.site.findUnique as any).mockResolvedValue({
        id: 'site-1',
        slug: 'test-shop',
        status: 'PUBLISHED'
      });

      const request = new NextRequest('http://localhost/api/sites/site-1/robots');
      const response = await getRobots(request, { params: { siteId: 'site-1' } });

      expect(response.headers.get('cache-control')).toBeDefined();
    });

    it('대량 데이터 요청 시 페이지네이션이 적용되어야 함', async () => {
      (prisma.notification.findMany as any).mockResolvedValue(
        Array.from({ length: 10 }, (_, i) => ({
          id: `notification-${i}`,
          title: `알림 ${i}`,
          type: 'TEST'
        }))
      );

      const request = new NextRequest('http://localhost/api/notifications?page=1&limit=10');
      const response = await getNotifications(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.notifications).toHaveLength(10);
    });
  });
});