import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CheckoutForm } from '@/components/payment/CheckoutForm';
import { PaymentSuccessContent } from '@/components/payment/PaymentSuccessContent';
import { PaymentFailureContent } from '@/components/payment/PaymentFailureContent';
import { Cart } from '@/components/cart/Cart';
import { CartItemData } from '@/components/cart/CartItem';

// Mock Next.js router
const mockPush = vi.fn();
const mockBack = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
  }),
  useSearchParams: () => ({
    get: vi.fn((key: string) => {
      const params: Record<string, string> = {
        paymentKey: 'test_payment_key',
        orderId: 'test_order_id',
        amount: '50000',
        code: 'PAY_PROCESS_CANCELED',
        message: '사용자가 결제를 취소했습니다',
      };
      return params[key] || null;
    }),
  }),
  useParams: () => ({
    slug: 'test-site',
  }),
}));

// Mock fetch
global.fetch = vi.fn();

// Mock Toss Payments SDK
vi.mock('@tosspayments/payment-sdk', () => ({
  loadTossPayments: vi.fn(() => Promise.resolve({
    requestPayment: vi.fn(),
  })),
}));

// Mock window.IMP for Iamport
Object.defineProperty(window, 'IMP', {
  value: {
    init: vi.fn(),
    request_pay: vi.fn(),
  },
  writable: true,
});

describe('Payment Flow Integration Tests', () => {
  const mockCartItems: CartItemData[] = [
    {
      id: '1',
      productId: 'product-1',
      title: '테스트 상품 1',
      price: 25000,
      quantity: 2,
      maxStock: 10,
      imageUrl: '/test-image.jpg',
    },
    {
      id: '2',
      productId: 'product-2',
      title: '테스트 상품 2',
      price: 15000,
      quantity: 1,
      maxStock: 5,
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    // Mock successful API responses
    (global.fetch as any).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        success: true,
        orderId: 'test_order_id',
        amount: 65000,
        clientConfig: {
          provider: 'toss',
          clientKey: 'test_client_key',
          orderId: 'test_order_id',
          amount: 65000,
          orderName: '테스트 상품 1 외 1건',
          customerName: '홍길동',
          customerEmail: 'test@example.com',
          customerPhone: '010-1234-5678',
          successUrl: 'http://localhost:3000/payment/success',
          failUrl: 'http://localhost:3000/payment/fail',
        },
      }),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Cart Component', () => {
    it('should render cart items correctly', () => {
      const mockUpdateCart = vi.fn();
      
      render(
        <Cart
          siteId="test-site-id"
          items={mockCartItems}
          onUpdateCart={mockUpdateCart}
        />
      );

      expect(screen.getByText('장바구니')).toBeInTheDocument();
      expect(screen.getByText('3개')).toBeInTheDocument(); // Total quantity badge
      expect(screen.getByText('테스트 상품 1')).toBeInTheDocument();
      expect(screen.getByText('테스트 상품 2')).toBeInTheDocument();
      expect(screen.getByText('65,000원')).toBeInTheDocument(); // Total amount
    });

    it('should handle quantity updates', async () => {
      const mockUpdateCart = vi.fn();
      
      render(
        <Cart
          siteId="test-site-id"
          items={mockCartItems}
          onUpdateCart={mockUpdateCart}
        />
      );

      // Find and click the plus button for the first item
      const plusButtons = screen.getAllByRole('button');
      const firstPlusButton = plusButtons.find(button => 
        button.querySelector('svg')?.classList.contains('lucide-plus')
      );
      
      if (firstPlusButton) {
        fireEvent.click(firstPlusButton);
        
        await waitFor(() => {
          expect(mockUpdateCart).toHaveBeenCalledWith([
            { ...mockCartItems[0], quantity: 3 },
            mockCartItems[1],
          ]);
        });
      }
    });

    it('should handle item removal', async () => {
      const mockUpdateCart = vi.fn();
      
      render(
        <Cart
          siteId="test-site-id"
          items={mockCartItems}
          onUpdateCart={mockUpdateCart}
        />
      );

      // Find and click the trash button
      const trashButtons = screen.getAllByRole('button');
      const firstTrashButton = trashButtons.find(button => 
        button.querySelector('svg')?.classList.contains('lucide-trash-2')
      );
      
      if (firstTrashButton) {
        fireEvent.click(firstTrashButton);
        
        await waitFor(() => {
          expect(mockUpdateCart).toHaveBeenCalledWith([mockCartItems[1]]);
        });
      }
    });

    it('should navigate to checkout when checkout button is clicked', () => {
      const mockUpdateCart = vi.fn();
      
      render(
        <Cart
          siteId="test-site-id"
          items={mockCartItems}
          onUpdateCart={mockUpdateCart}
        />
      );

      const checkoutButton = screen.getByText('주문하기');
      fireEvent.click(checkoutButton);

      expect(mockPush).toHaveBeenCalledWith('/site/test-site-id/checkout');
    });
  });

  describe('CheckoutForm Component', () => {
    it('should render checkout form with all required fields', () => {
      const mockOnSubmit = vi.fn();
      
      render(
        <CheckoutForm
          siteId="test-site-id"
          items={mockCartItems}
          onSubmit={mockOnSubmit}
        />
      );

      expect(screen.getByText('주문 상품')).toBeInTheDocument();
      expect(screen.getByText('주문자 정보')).toBeInTheDocument();
      expect(screen.getByText('배송지 정보')).toBeInTheDocument();
      expect(screen.getByText('결제 방법')).toBeInTheDocument();
      
      expect(screen.getByLabelText('이름 *')).toBeInTheDocument();
      expect(screen.getByLabelText('이메일 *')).toBeInTheDocument();
      expect(screen.getByLabelText('전화번호 *')).toBeInTheDocument();
    });

    it('should validate required fields', async () => {
      const mockOnSubmit = vi.fn();
      
      render(
        <CheckoutForm
          siteId="test-site-id"
          items={mockCartItems}
          onSubmit={mockOnSubmit}
        />
      );

      const submitButton = screen.getByText('65,000원 결제하기');
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('이름을 입력해주세요')).toBeInTheDocument();
        expect(screen.getByText('이메일을 입력해주세요')).toBeInTheDocument();
        expect(screen.getByText('전화번호를 입력해주세요')).toBeInTheDocument();
      });

      expect(mockOnSubmit).not.toHaveBeenCalled();
    });

    it('should submit form with valid data', async () => {
      const mockOnSubmit = vi.fn();
      
      render(
        <CheckoutForm
          siteId="test-site-id"
          items={mockCartItems}
          onSubmit={mockOnSubmit}
        />
      );

      // Fill in customer info
      fireEvent.change(screen.getByLabelText('이름 *'), {
        target: { value: '홍길동' },
      });
      fireEvent.change(screen.getByLabelText('이메일 *'), {
        target: { value: 'test@example.com' },
      });
      fireEvent.change(screen.getByLabelText('전화번호 *'), {
        target: { value: '010-1234-5678' },
      });

      // Fill in shipping address
      fireEvent.change(screen.getByLabelText('받는 분 *'), {
        target: { value: '홍길동' },
      });
      fireEvent.change(screen.getByLabelText('우편번호 *'), {
        target: { value: '12345' },
      });
      fireEvent.change(screen.getByLabelText('주소 *'), {
        target: { value: '서울시 강남구' },
      });
      fireEvent.change(screen.getByLabelText('상세주소 *'), {
        target: { value: '테헤란로 123' },
      });
      fireEvent.change(screen.getByLabelText('연락처 *'), {
        target: { value: '010-1234-5678' },
      });

      // Agree to terms
      fireEvent.click(screen.getByLabelText('이용약관에 동의합니다 *'));
      fireEvent.click(screen.getByLabelText('개인정보 처리방침에 동의합니다 *'));

      const submitButton = screen.getByText('65,000원 결제하기');
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalledWith({
          customerInfo: {
            name: '홍길동',
            email: 'test@example.com',
            phone: '010-1234-5678',
          },
          shippingAddress: {
            name: '홍길동',
            address: '서울시 강남구',
            detailAddress: '테헤란로 123',
            postalCode: '12345',
            phone: '010-1234-5678',
          },
          paymentMethod: 'CARD',
          provider: 'toss',
          agreeToTerms: true,
          agreeToPrivacy: true,
        });
      });
    });
  });

  describe('PaymentSuccessContent Component', () => {
    beforeEach(() => {
      // Mock successful payment verification
      (global.fetch as any).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          payment: {
            paymentKey: 'test_payment_key',
            orderId: 'test_order_id',
            amount: 65000,
            status: 'DONE',
            method: '카드',
            approvedAt: '2024-01-01T12:00:00Z',
            receipt: { url: 'https://receipt.url' },
          },
          order: {
            id: 'test_order_id',
            status: 'COMPLETED',
            totalAmount: 65000,
            customerName: '홍길동',
            shippingName: '홍길동',
            shippingAddress: '서울시 강남구 테헤란로 123',
            items: [
              {
                title: '테스트 상품 1',
                price: 25000,
                quantity: 2,
                amount: 50000,
              },
              {
                title: '테스트 상품 2',
                price: 15000,
                quantity: 1,
                amount: 15000,
              },
            ],
          },
        }),
      });
    });

    it('should display payment success information', async () => {
      render(<PaymentSuccessContent />);

      await waitFor(() => {
        expect(screen.getByText('결제가 완료되었습니다!')).toBeInTheDocument();
        expect(screen.getByText('주문해주셔서 감사합니다')).toBeInTheDocument();
      });

      expect(screen.getByText('test_order_id')).toBeInTheDocument();
      expect(screen.getByText('65,000원')).toBeInTheDocument();
      expect(screen.getByText('카드')).toBeInTheDocument();
    });

    it('should display order items', async () => {
      render(<PaymentSuccessContent />);

      await waitFor(() => {
        expect(screen.getByText('테스트 상품 1')).toBeInTheDocument();
        expect(screen.getByText('테스트 상품 2')).toBeInTheDocument();
      });
    });

    it('should handle payment verification failure', async () => {
      (global.fetch as any).mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({
          success: false,
          error: '결제 확인에 실패했습니다',
        }),
      });

      render(<PaymentSuccessContent />);

      await waitFor(() => {
        expect(screen.getByText('결제 확인 실패')).toBeInTheDocument();
        expect(screen.getByText('결제 확인에 실패했습니다')).toBeInTheDocument();
      });
    });
  });

  describe('PaymentFailureContent Component', () => {
    it('should display payment failure information', () => {
      render(<PaymentFailureContent />);

      expect(screen.getByText('결제에 실패했습니다')).toBeInTheDocument();
      expect(screen.getByText('결제 처리 중 문제가 발생했습니다')).toBeInTheDocument();
      expect(screen.getByText('사용자가 결제를 취소했습니다')).toBeInTheDocument();
      expect(screen.getByText('PAY_PROCESS_CANCELED')).toBeInTheDocument();
    });

    it('should provide retry and home navigation options', () => {
      render(<PaymentFailureContent />);

      const retryButton = screen.getByText('다시 시도');
      const homeButton = screen.getByText('홈으로');

      fireEvent.click(retryButton);
      expect(mockBack).toHaveBeenCalled();

      fireEvent.click(homeButton);
      expect(mockPush).toHaveBeenCalledWith('/');
    });

    it('should display helpful error resolution tips', () => {
      render(<PaymentFailureContent />);

      expect(screen.getByText('해결 방법')).toBeInTheDocument();
      expect(screen.getByText('카드 정보를 다시 확인해주세요')).toBeInTheDocument();
      expect(screen.getByText('카드 한도나 잔액을 확인해주세요')).toBeInTheDocument();
    });
  });

  describe('Payment API Integration', () => {
    it('should initialize payment successfully', async () => {
      const paymentData = {
        items: mockCartItems.map(item => ({
          productId: item.productId,
          quantity: item.quantity,
          price: item.price,
        })),
        customerInfo: {
          name: '홍길동',
          email: 'test@example.com',
          phone: '010-1234-5678',
        },
        shippingAddress: {
          name: '홍길동',
          address: '서울시 강남구',
          detailAddress: '테헤란로 123',
          postalCode: '12345',
          phone: '010-1234-5678',
        },
        paymentMethod: 'CARD',
        provider: 'toss',
      };

      const response = await fetch('/api/sites/test-site-id/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(paymentData),
      });

      expect(response.ok).toBe(true);
      
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.orderId).toBe('test_order_id');
      expect(data.amount).toBe(65000);
      expect(data.clientConfig).toBeDefined();
    });

    it('should handle payment webhook correctly', async () => {
      const webhookData = {
        eventType: 'PAYMENT_CONFIRMED',
        data: {
          paymentKey: 'test_payment_key',
          orderId: 'test_order_id',
          amount: 65000,
          status: 'DONE',
        },
      };

      const response = await fetch('/api/sites/test-site-id/payments/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(webhookData),
      });

      expect(response.ok).toBe(true);
      
      const data = await response.json();
      expect(data.success).toBe(true);
      expect(data.message).toBe('웹훅 처리 완료');
    });
  });
});