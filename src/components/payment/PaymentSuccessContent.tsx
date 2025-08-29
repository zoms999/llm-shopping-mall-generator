'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Package, MapPin, CreditCard, ArrowRight, Home } from 'lucide-react';

interface PaymentResult {
  success: boolean;
  payment?: {
    paymentKey: string;
    orderId: string;
    amount: number;
    status: string;
    method: string;
    approvedAt: string;
    receipt?: { url: string };
  };
  order?: {
    id: string;
    status: string;
    totalAmount: number;
    customerName: string;
    shippingName: string;
    shippingAddress: string;
    items: Array<{
      title: string;
      price: number;
      quantity: number;
      amount: number;
    }>;
  };
  error?: string;
}

export function PaymentSuccessContent() {
  const [paymentResult, setPaymentResult] = useState<PaymentResult | null>(null);
  const [loading, setLoading] = useState(true);
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const confirmPayment = async () => {
      try {
        const paymentKey = searchParams.get('paymentKey');
        const orderId = searchParams.get('orderId');
        const amount = searchParams.get('amount');

        if (!paymentKey || !orderId || !amount) {
          setPaymentResult({
            success: false,
            error: '결제 정보가 누락되었습니다',
          });
          return;
        }

        // 사이트 ID 추출 (주문 ID에서)
        const siteId = orderId.split('_')[0];

        const response = await fetch(
          `/api/sites/${siteId}/payments/webhook?paymentKey=${paymentKey}&orderId=${orderId}&amount=${amount}`
        );

        const data = await response.json();

        if (response.ok && data.success) {
          setPaymentResult({
            success: true,
            payment: data.payment,
            order: data.order,
          });
        } else {
          setPaymentResult({
            success: false,
            error: data.error || '결제 확인에 실패했습니다',
          });
        }
      } catch (error) {
        console.error('결제 확인 오류:', error);
        setPaymentResult({
          success: false,
          error: '결제 확인 중 오류가 발생했습니다',
        });
      } finally {
        setLoading(false);
      }
    };

    confirmPayment();
  }, [searchParams]);

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">결제 확인 중...</h2>
          <p className="text-gray-600">잠시만 기다려주세요</p>
        </CardContent>
      </Card>
    );
  }

  if (!paymentResult?.success) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Package className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-xl font-semibold text-red-900 mb-2">결제 확인 실패</h2>
          <p className="text-red-600 mb-6">{paymentResult?.error}</p>
          <Button onClick={() => router.push('/')} className="w-full">
            홈으로 돌아가기
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { payment, order } = paymentResult;

  return (
    <div className="space-y-6">
      {/* 결제 완료 헤더 */}
      <Card>
        <CardContent className="p-8 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-green-900 mb-2">결제가 완료되었습니다!</h1>
          <p className="text-gray-600">주문해주셔서 감사합니다</p>
        </CardContent>
      </Card>

      {/* 주문 정보 */}
      {order && (
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Package className="w-5 h-5" />
              주문 정보
            </h3>
            
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-600">주문번호</span>
                <span className="font-medium">{order.id}</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-600">주문 상태</span>
                <Badge variant="default">주문 완료</Badge>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-600">결제 금액</span>
                <span className="font-bold text-lg">{order.totalAmount.toLocaleString()}원</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 결제 정보 */}
      {payment && (
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              결제 정보
            </h3>
            
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-600">결제 방법</span>
                <span className="font-medium">{payment.method}</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-600">결제 일시</span>
                <span className="font-medium">
                  {new Date(payment.approvedAt).toLocaleString('ko-KR')}
                </span>
              </div>
              
              {payment.receipt && (
                <div className="flex justify-between">
                  <span className="text-gray-600">영수증</span>
                  <a 
                    href={payment.receipt.url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:text-blue-800 underline"
                  >
                    영수증 보기
                  </a>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 배송 정보 */}
      {order && (
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5" />
              배송 정보
            </h3>
            
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-600">받는 분</span>
                <span className="font-medium">{order.shippingName}</span>
              </div>
              
              <div className="flex justify-between">
                <span className="text-gray-600">배송지</span>
                <span className="font-medium text-right">
                  {order.shippingAddress}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 주문 상품 목록 */}
      {order?.items && (
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-4">주문 상품</h3>
            
            <div className="space-y-3">
              {order.items.map((item, index) => (
                <div key={index} className="flex justify-between items-center py-2 border-b last:border-b-0">
                  <div>
                    <h4 className="font-medium">{item.title}</h4>
                    <p className="text-sm text-gray-600">
                      {item.price.toLocaleString()}원 × {item.quantity}개
                    </p>
                  </div>
                  <span className="font-medium">
                    {item.amount.toLocaleString()}원
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 안내 메시지 */}
      <Card>
        <CardContent className="p-6">
          <div className="bg-blue-50 p-4 rounded-lg">
            <h4 className="font-medium text-blue-900 mb-2">다음 단계</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• 상품 준비가 완료되면 배송 안내 메일을 보내드립니다</li>
              <li>• 배송 조회는 발송 후 가능합니다</li>
              <li>• 문의사항이 있으시면 고객센터로 연락해주세요</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* 액션 버튼 */}
      <div className="flex gap-3">
        <Button 
          variant="outline" 
          onClick={() => router.push('/')}
          className="flex-1 flex items-center justify-center gap-2"
        >
          <Home className="w-4 h-4" />
          홈으로
        </Button>
        <Button 
          onClick={() => router.push('/orders')}
          className="flex-1 flex items-center justify-center gap-2"
        >
          주문 내역 보기
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}