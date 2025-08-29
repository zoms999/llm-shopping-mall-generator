'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { XCircle, ArrowLeft, RefreshCw, Home } from 'lucide-react';

interface PaymentFailureInfo {
  code?: string;
  message?: string;
  orderId?: string;
}

export function PaymentFailureContent() {
  const [failureInfo, setFailureInfo] = useState<PaymentFailureInfo>({});
  const [loading, setLoading] = useState(true);
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const code = searchParams.get('code');
    const message = searchParams.get('message');
    const orderId = searchParams.get('orderId');

    setFailureInfo({
      code: code || undefined,
      message: message || '결제가 취소되었거나 실패했습니다',
      orderId: orderId || undefined,
    });

    setLoading(false);
  }, [searchParams]);

  const handleRetry = () => {
    // 이전 페이지로 돌아가기 (결제 페이지)
    router.back();
  };

  const handleGoHome = () => {
    router.push('/');
  };

  const getFailureReason = (code?: string): string => {
    if (!code) return '알 수 없는 오류가 발생했습니다';

    const errorMessages: Record<string, string> = {
      'PAY_PROCESS_CANCELED': '사용자가 결제를 취소했습니다',
      'PAY_PROCESS_ABORTED': '결제 진행 중 오류가 발생했습니다',
      'REJECT_CARD_COMPANY': '카드사에서 결제를 거절했습니다',
      'INVALID_CARD_COMPANY': '유효하지 않은 카드입니다',
      'NOT_SUPPORTED_INSTALLMENT': '지원하지 않는 할부 개월수입니다',
      'EXCEED_MAX_DAILY_PAYMENT_COUNT': '일일 결제 한도를 초과했습니다',
      'EXCEED_MAX_PAYMENT_MONEY': '결제 금액 한도를 초과했습니다',
      'CARD_PROCESSING_ERROR': '카드 처리 중 오류가 발생했습니다',
      'SYSTEM_ERROR': '시스템 오류가 발생했습니다',
      'NETWORK_ERROR': '네트워크 오류가 발생했습니다',
    };

    return errorMessages[code] || '결제 처리 중 오류가 발생했습니다';
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="animate-spin w-8 h-8 border-4 border-red-500 border-t-transparent rounded-full mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">결제 결과 확인 중...</h2>
          <p className="text-gray-600">잠시만 기다려주세요</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* 결제 실패 헤더 */}
      <Card>
        <CardContent className="p-8 text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <XCircle className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-2xl font-bold text-red-900 mb-2">결제에 실패했습니다</h1>
          <p className="text-gray-600">결제 처리 중 문제가 발생했습니다</p>
        </CardContent>
      </Card>

      {/* 실패 상세 정보 */}
      <Card>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold mb-4">실패 상세 정보</h3>
          
          <div className="space-y-3">
            {failureInfo.orderId && (
              <div className="flex justify-between">
                <span className="text-gray-600">주문번호</span>
                <span className="font-medium">{failureInfo.orderId}</span>
              </div>
            )}
            
            <div className="flex justify-between">
              <span className="text-gray-600">실패 사유</span>
              <span className="font-medium text-red-600">
                {getFailureReason(failureInfo.code)}
              </span>
            </div>
            
            {failureInfo.code && (
              <div className="flex justify-between">
                <span className="text-gray-600">오류 코드</span>
                <span className="font-mono text-sm">{failureInfo.code}</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 해결 방법 안내 */}
      <Card>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold mb-4">해결 방법</h3>
          
          <div className="bg-blue-50 p-4 rounded-lg">
            <ul className="text-sm text-blue-800 space-y-2">
              <li>• 카드 정보를 다시 확인해주세요</li>
              <li>• 카드 한도나 잔액을 확인해주세요</li>
              <li>• 다른 결제 수단을 이용해보세요</li>
              <li>• 잠시 후 다시 시도해주세요</li>
              <li>• 문제가 지속되면 고객센터로 문의해주세요</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* 액션 버튼 */}
      <div className="flex gap-3">
        <Button 
          variant="outline" 
          onClick={handleGoHome}
          className="flex-1 flex items-center justify-center gap-2"
        >
          <Home className="w-4 h-4" />
          홈으로
        </Button>
        <Button 
          onClick={handleRetry}
          className="flex-1 flex items-center justify-center gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          다시 시도
        </Button>
      </div>

      {/* 고객센터 안내 */}
      <Card>
        <CardContent className="p-4">
          <div className="bg-gray-50 p-3 rounded-lg text-center">
            <h4 className="font-medium text-gray-900 text-sm mb-1">도움이 필요하신가요?</h4>
            <p className="text-xs text-gray-600">
              결제 관련 문의사항이 있으시면 고객센터로 연락해주세요
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}