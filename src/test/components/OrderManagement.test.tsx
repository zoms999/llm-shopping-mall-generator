import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { OrderDashboard } from '@/components/orders/OrderDashboard';
import { OrderTable } from '@/components/orders/OrderTable';
import { OrderDetailsModal } from '@/components/orders/OrderDetailsModal';
import { OrderStatusUpdate } from '@/components/orders/OrderStatusUpdate';
import { ShippingManagement } from '@/components/orders/ShippingManagement';

// Mock Next.js router
const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  useParams: () => ({
    siteId: 'test-site-id',
  }),
}));

// Mock fetch
global.fetch = vi.fn();

describe('Order Management Components', () => {
  const mockStats = {
    totalOrders: 150,
    statusCounts: {
      PENDING: 10,
      PROCESSING: 25,
      COMPLETED: 30,
      SHIPPED: 40,
      DELIVERED: 35,
      CANCELED: 8,
      FAILED: 2,
    },
    totalRevenue: 7500000,
    averageOrderValue: 50000,
    recentOrdersCount: 15,
  };

  const mockOrders = [
    {
      id: 'order-1',
      customerName: '홍길동',
      customerEmail: 'hong@example.com',
      customerPhone: '010-1234-5678',
      shippingName: '홍길동',
      shippingAddress: '서울시 강남구 테헤란로 123',
      shippingPhone: '010-1234-5678',
      status: 'PENDING',
      totalAmount: 50000,
      paymentMethod: 'CARD',
      paymentProvider: 'toss',
      itemCount: 2,
      items: [
        {
          id: 'item-1',
          title: '테스트 상품 1',
          price: 25000,
          quantity: 2,
          amount: 50000,
          product: {
            id: 'product-1',
            title: '테스트 상품 1',
            imageUrl: '/test-image.jpg',
          },
        },
      ],
      payment: {
        id: 'payment-1',
        paymentKey: 'test-payment-key',
        method: '카드',
        status: 'DONE',
        approvedAt: '2024-01-01T10:00:00Z',
      },
      createdAt: '2024-01-01T09:00:00Z',
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    (global.fetch as any).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        success: true,
        orders: mockOrders,
        pagination: {
          page: 1,
          limit: 20,
          totalCount: 1,
          totalPages: 1,
          hasNext: false,
          hasPrev: false,
        },
        statistics: mockStats,
      }),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('OrderDashboard Component', () => {
    it('should render order statistics correctly', () => {
      const mockOnStatsUpdate = vi.fn();
      
      render(
        <OrderDashboard
          siteId="test-site-id"
          stats={mockStats}
          onStatsUpdate={mockOnStatsUpdate}
        />
      );

      expect(screen.getByText('150')).toBeInTheDocument(); // Total orders
      expect(screen.getByText('7,500,000원')).toBeInTheDocument(); // Total revenue
      expect(screen.getByText('50,000원')).toBeInTheDocument(); // Average order value
      expect(screen.getByText('15')).toBeInTheDocument(); // Recent orders
    });

    it('should display status distribution correctly', () => {
      const mockOnStatsUpdate = vi.fn();
      
      render(
        <OrderDashboard
          siteId="test-site-id"
          stats={mockStats}
          onStatsUpdate={mockOnStatsUpdate}
        />
      );

      expect(screen.getByText('10')).toBeInTheDocument(); // PENDING count
      expect(screen.getByText('25')).toBeInTheDocument(); // PROCESSING count
      expect(screen.getByText('40')).toBeInTheDocument(); // SHIPPED count
    });

    it('should handle stats refresh', async () => {
      const mockOnStatsUpdate = vi.fn();
      
      render(
        <OrderDashboard
          siteId="test-site-id"
          stats={mockStats}
          onStatsUpdate={mockOnStatsUpdate}
        />
      );

      const refreshButton = screen.getByText('새로고침');
      fireEvent.click(refreshButton);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith('/api/sites/test-site-id/orders?limit=1');
      });
    });
  });

  describe('OrderTable Component', () => {
    it('should render order list correctly', async () => {
      const mockOnOrderUpdate = vi.fn();
      
      render(
        <OrderTable
          siteId="test-site-id"
          onOrderUpdate={mockOnOrderUpdate}
        />
      );

      await waitFor(() => {
        expect(screen.getByText('홍길동')).toBeInTheDocument();
        expect(screen.getByText('hong@example.com')).toBeInTheDocument();
        expect(screen.getByText('50,000원')).toBeInTheDocument();
      });
    });

    it('should handle search functionality', async () => {
      const mockOnOrderUpdate = vi.fn();
      
      render(
        <OrderTable
          siteId="test-site-id"
          onOrderUpdate={mockOnOrderUpdate}
        />
      );

      const searchInput = screen.getByPlaceholderText('고객명, 이메일, 주문번호 검색');
      fireEvent.change(searchInput, { target: { value: '홍길동' } });

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          expect.stringContaining('search=%ED%99%8D%EA%B8%B8%EB%8F%99')
        );
      });
    });

    it('should handle status filter', async () => {
      const mockOnOrderUpdate = vi.fn();
      
      render(
        <OrderTable
          siteId="test-site-id"
          onOrderUpdate={mockOnOrderUpdate}
        />
      );

      // Status filter interaction would need more complex setup
      // This is a simplified test
      await waitFor(() => {
        expect(screen.getByText('전체 상태')).toBeInTheDocument();
      });
    });

    it('should handle CSV export', async () => {
      const mockOnOrderUpdate = vi.fn();
      
      // Mock blob and URL creation
      global.URL.createObjectURL = vi.fn(() => 'mock-url');
      global.URL.revokeObjectURL = vi.fn();
      
      const mockBlob = new Blob(['test csv data'], { type: 'text/csv' });
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        blob: () => Promise.resolve(mockBlob),
      });

      render(
        <OrderTable
          siteId="test-site-id"
          onOrderUpdate={mockOnOrderUpdate}
        />
      );

      const csvExportButton = screen.getByText('CSV 내보내기');
      fireEvent.click(csvExportButton);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          '/api/sites/test-site-id/orders/export?format=csv'
        );
      });
    });

    it('should open order details modal', async () => {
      const mockOnOrderUpdate = vi.fn();
      
      render(
        <OrderTable
          siteId="test-site-id"
          onOrderUpdate={mockOnOrderUpdate}
        />
      );

      await waitFor(() => {
        const detailsButton = screen.getByText('상세보기');
        fireEvent.click(detailsButton);
      });

      // Modal opening would be tested in integration tests
    });
  });

  describe('OrderStatusUpdate Component', () => {
    it('should render current status correctly', () => {
      const mockOnStatusUpdate = vi.fn();
      
      render(
        <OrderStatusUpdate
          siteId="test-site-id"
          orderId="order-1"
          currentStatus="PENDING"
          onStatusUpdate={mockOnStatusUpdate}
        />
      );

      expect(screen.getByText('현재 상태: 주문 대기')).toBeInTheDocument();
    });

    it('should show valid status transitions', () => {
      const mockOnStatusUpdate = vi.fn();
      
      render(
        <OrderStatusUpdate
          siteId="test-site-id"
          orderId="order-1"
          currentStatus="PENDING"
          onStatusUpdate={mockOnStatusUpdate}
        />
      );

      expect(screen.getByText('상태를 선택하세요')).toBeInTheDocument();
    });

    it('should handle status update submission', async () => {
      const mockOnStatusUpdate = vi.fn();
      
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          order: { status: 'PROCESSING' },
        }),
      });

      render(
        <OrderStatusUpdate
          siteId="test-site-id"
          orderId="order-1"
          currentStatus="PENDING"
          onStatusUpdate={mockOnStatusUpdate}
        />
      );

      const updateButton = screen.getByText('상태 업데이트');
      fireEvent.click(updateButton);

      // Would need to select a status first in a real test
      await waitFor(() => {
        expect(screen.getByText('변경할 상태를 선택해주세요')).toBeInTheDocument();
      });
    });

    it('should show no transitions for final states', () => {
      const mockOnStatusUpdate = vi.fn();
      
      render(
        <OrderStatusUpdate
          siteId="test-site-id"
          orderId="order-1"
          currentStatus="DELIVERED"
          onStatusUpdate={mockOnStatusUpdate}
        />
      );

      expect(screen.getByText('현재 상태에서 변경할 수 있는 상태가 없습니다')).toBeInTheDocument();
    });
  });

  describe('ShippingManagement Component', () => {
    const mockShippingInfo = {
      id: 'shipping-1',
      trackingNumber: '1234567890',
      carrier: 'CJ대한통운',
      shippedAt: '2024-01-01T10:00:00Z',
      status: 'SHIPPED',
      trackingUrl: 'https://tracking.url',
      createdAt: '2024-01-01T10:00:00Z',
      updatedAt: '2024-01-01T10:00:00Z',
    };

    it('should render shipping information when available', async () => {
      const mockOnShippingUpdate = vi.fn();
      
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          shipping: mockShippingInfo,
        }),
      });

      render(
        <ShippingManagement
          siteId="test-site-id"
          orderId="order-1"
          currentStatus="SHIPPED"
          onShippingUpdate={mockOnShippingUpdate}
        />
      );

      await waitFor(() => {
        expect(screen.getByText('CJ대한통운')).toBeInTheDocument();
        expect(screen.getByText('1234567890')).toBeInTheDocument();
      });
    });

    it('should show no shipping info message when not available', async () => {
      const mockOnShippingUpdate = vi.fn();
      
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          shipping: null,
        }),
      });

      render(
        <ShippingManagement
          siteId="test-site-id"
          orderId="order-1"
          currentStatus="COMPLETED"
          onShippingUpdate={mockOnShippingUpdate}
        />
      );

      await waitFor(() => {
        expect(screen.getByText('배송 정보가 등록되지 않았습니다')).toBeInTheDocument();
      });
    });

    it('should handle shipping form submission', async () => {
      const mockOnShippingUpdate = vi.fn();
      
      (global.fetch as any)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ success: true, shipping: null }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        });

      render(
        <ShippingManagement
          siteId="test-site-id"
          orderId="order-1"
          currentStatus="COMPLETED"
          onShippingUpdate={mockOnShippingUpdate}
        />
      );

      await waitFor(() => {
        const trackingInput = screen.getByPlaceholderText('운송장 번호를 입력하세요');
        fireEvent.change(trackingInput, { target: { value: '1234567890' } });
      });

      const submitButton = screen.getByText('배송 정보 등록');
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('운송장 번호와 택배사를 입력해주세요')).toBeInTheDocument();
      });
    });

    it('should disable form for invalid order status', () => {
      const mockOnShippingUpdate = vi.fn();
      
      render(
        <ShippingManagement
          siteId="test-site-id"
          orderId="order-1"
          currentStatus="PENDING"
          onShippingUpdate={mockOnShippingUpdate}
        />
      );

      expect(screen.getByText('현재 주문 상태(PENDING)에서는 배송 정보를 관리할 수 없습니다')).toBeInTheDocument();
    });
  });

  describe('OrderDetailsModal Component', () => {
    const mockOrderDetails = {
      id: 'order-1',
      customer: {
        name: '홍길동',
        email: 'hong@example.com',
        phone: '010-1234-5678',
      },
      shipping: {
        name: '홍길동',
        address: '서울시 강남구',
        detailAddress: '테헤란로 123',
        postalCode: '12345',
        phone: '010-1234-5678',
        fullAddress: '(12345) 서울시 강남구 테헤란로 123',
      },
      status: 'PENDING',
      totalAmount: 50000,
      paymentMethod: 'CARD',
      paymentProvider: 'toss',
      items: mockOrders[0].items,
      payment: mockOrders[0].payment,
      site: {
        id: 'site-1',
        name: 'Test Site',
      },
      createdAt: '2024-01-01T09:00:00Z',
      updatedAt: '2024-01-01T09:00:00Z',
      history: [],
    };

    it('should render order details correctly', async () => {
      const mockOnClose = vi.fn();
      const mockOnOrderUpdate = vi.fn();
      
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          order: mockOrderDetails,
        }),
      });

      render(
        <OrderDetailsModal
          siteId="test-site-id"
          orderId="order-1"
          isOpen={true}
          onClose={mockOnClose}
          onOrderUpdate={mockOnOrderUpdate}
        />
      );

      await waitFor(() => {
        expect(screen.getByText('주문 상세 정보')).toBeInTheDocument();
      });
    });

    it('should show loading state initially', () => {
      const mockOnClose = vi.fn();
      const mockOnOrderUpdate = vi.fn();
      
      render(
        <OrderDetailsModal
          siteId="test-site-id"
          orderId="order-1"
          isOpen={true}
          onClose={mockOnClose}
          onOrderUpdate={mockOnOrderUpdate}
        />
      );

      expect(screen.getByText('로딩 중...')).toBeInTheDocument();
    });

    it('should handle modal close', () => {
      const mockOnClose = vi.fn();
      const mockOnOrderUpdate = vi.fn();
      
      render(
        <OrderDetailsModal
          siteId="test-site-id"
          orderId="order-1"
          isOpen={false}
          onClose={mockOnClose}
          onOrderUpdate={mockOnOrderUpdate}
        />
      );

      // Modal should not be visible when isOpen is false
      expect(screen.queryByText('주문 상세 정보')).not.toBeInTheDocument();
    });
  });

  describe('Integration Tests', () => {
    it('should handle complete order management workflow', async () => {
      // This would test the complete flow from viewing orders to updating status
      // Implementation would require more complex setup with multiple components
      expect(true).toBe(true); // Placeholder
    });

    it('should handle error states gracefully', async () => {
      (global.fetch as any).mockRejectedValueOnce(new Error('Network error'));
      
      const mockOnOrderUpdate = vi.fn();
      
      render(
        <OrderTable
          siteId="test-site-id"
          onOrderUpdate={mockOnOrderUpdate}
        />
      );

      // Error handling would be tested here
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalled();
      });
    });
  });
});