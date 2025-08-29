'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { CheckoutForm } from '@/components/payment/CheckoutForm';
import { CartItemData } from '@/components/cart/CartItem';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, ShoppingCart } from 'lucide-react';

interface CheckoutFormData {
  customerInfo: {
    name: string;
    email: string;
    phone: string;
  };
  shippingAddress: {
    name: string;
    address: string;
    detailAddress: string;
    postalCode: string;
    phone: string;
  };
  paymentMethod: string;
  provider: string;
  agreeToTerms: boolean;
  agreeToPrivacy: boolean;
}

export default function CheckoutPage() {
  const params = useParams();
  const router = useRouter();
  const [cartItems, setCartItems] = useState<CartItemData[]>([]);
  const [siteInfo, setSiteInfo] = useState<{ id: string; name: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const siteSlug = params.slug as string;

  useEffect(() => {
    // 세션 스토리지에서 장바구니 데이터 로드
    const savedCart = sessionStorage.getItem('cart');
    if (savedCart) {
      try {
        const parsedCart = JSON.parse(savedCart);
        setCartItems(parsedCart);
      } catch (error) {
        console.error('장바구니 데이터 파싱 오류:', error);
        router.push(`/site/${siteSlug}`);
      }
    } else {
      // 장바구니가 비어있으면 사이트로 리디렉션
      router.push(`/site/${siteSlug}`);
    }

    // 사이트 정보 로드
    fetchSiteInfo();
  }, [siteSlug, router]);

  const fetchSiteInfo = async () => {
    try {
      const response = await fetch(`/api/sites/by-slug/${siteSlug}`);
      if (response.ok) {
        const data = await response.json();
        setSiteInfo({ id: data.id, name: data.name });
      }
    } catch (error) {
      console.error('사이트 정보 로드 오류:', error);
    }
  };

  const handlePaymentSubmit = async (formData: CheckoutFormData) => {
    if (!siteInfo) {
      setError('사이트 정보를 불러올 수 없습니다');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // 결제 초기화 API 호출
      const response = await fetch(`/api/sites/${siteInfo.id}/payments/initialize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: cartItems.map(item => ({
            productId: item.productId,
            quantity: item.quantity,
            price: item.price,
          })),
          customerInfo: formData.customerInfo,
          shippingAddress: formData.shippingAddress,
          paymentMethod: formData.paymentMethod,
          provider: formData.provider,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '결제 초기화에 실패했습니다');
      }

      if (!data.success) {
        throw new Error(data.error || '결제 초기화에 실패했습니다');
      }

      // 결제창 호출
      await initiatePayment(data.clientConfig, formData.provider);

    } catch (error) {
      console.error('결제 처리 오류:', error);
      setError(error instanceof Error ? error.message : '결제 처리 중 오류가 발생했습니다');
    } finally {
      setIsLoading(false);
    }
  };

  const initiatePayment = async (clientConfig: any, provider: string) => {
    try {
      if (provider === 'toss') {
        // 토스페이먼츠 결제창 호출
        const { loadTossPayments } = await import('@tosspayments/payment-sdk');
        const tossPayments = await loadTossPayments(clientConfig.clientKey);

        await tossPayments.requestPayment('카드', {
          amount: clientConfig.amount,
          orderId: clientConfig.orderId,
          orderName: clientConfig.orderName,
          customerName: clientConfig.customerName,
          customerEmail: clientConfig.customerEmail,
          customerMobilePhone: clientConfig.customerPhone,
          successUrl: clientConfig.successUrl,
          failUrl: clientConfig.failUrl,
        });
      } else if (provider === 'iamport') {
        // 아임포트 결제창 호출
        const { IMP } = window as any;
        if (!IMP) {
          throw new Error('아임포트 SDK가 로드되지 않았습니다');
        }

        IMP.init(clientConfig.clientKey);
        
        IMP.request_pay({
          pg: 'html5_inicis',
          pay_method: clientConfig.paymentMethod?.toLowerCase() || 'card',
          merchant_uid: clientConfig.orderId,
          name: clientConfig.orderName,
          amount: clientConfig.amount,
          buyer_name: clientConfig.customerName,
          buyer_email: clientConfig.customerEmail,
          buyer_tel: clientConfig.customerPhone,
        }, (response: any) => {
          if (response.success) {
            // 결제 성공 시 성공 페이지로 이동
            window.location.href = `${clientConfig.successUrl}?paymentKey=${response.imp_uid}&orderId=${response.merchant_uid}&amount=${response.paid_amount}`;
          } else {
            // 결제 실패 시 실패 페이지로 이동
            window.location.href = `${clientConfig.failUrl}?code=${response.error_code}&message=${response.error_msg}`;
          }
        });
      }
    } catch (error) {
      console.error('결제창 호출 오류:', error);
      setError('결제창을 열 수 없습니다. 다시 시도해주세요.');
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4">
        <Card>
          <CardContent className="p-8 text-center">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <ShoppingCart className="w-8 h-8 text-gray-400" />
            </div>
            <h2 className="text-xl font-semibold mb-2">장바구니가 비어있습니다</h2>
            <p className="text-gray-600 mb-4">주문할 상품을 먼저 선택해주세요</p>
            <Button onClick={() => router.push(`/site/${siteSlug}`)}>
              쇼핑 계속하기
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <div className="bg-white border-b">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              onClick={() => router.push(`/site/${siteSlug}`)}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              쇼핑 계속하기
            </Button>
            <div className="flex-1">
              <h1 className="text-xl font-semibold">주문/결제</h1>
              {siteInfo && (
                <p className="text-sm text-gray-600">{siteInfo.name}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 메인 콘텐츠 */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        {error && (
          <Card className="mb-6">
            <CardContent className="p-4">
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-red-800 font-medium">오류가 발생했습니다</p>
                <p className="text-red-600 text-sm mt-1">{error}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {siteInfo && (
          <CheckoutForm
            siteId={siteInfo.id}
            items={cartItems}
            onSubmit={handlePaymentSubmit}
            isLoading={isLoading}
          />
        )}
      </div>

      {/* 아임포트 SDK 로드 */}
      <script src="https://cdn.iamport.kr/v1/iamport.js" async />
    </div>
  );
}