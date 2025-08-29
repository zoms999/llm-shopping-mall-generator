import { Suspense } from 'react';
import { PaymentFailureContent } from '@/components/payment/PaymentFailureContent';

export default function PaymentFailurePage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <Suspense fallback={<PaymentLoadingSkeleton />}>
          <PaymentFailureContent />
        </Suspense>
      </div>
    </div>
  );
}

function PaymentLoadingSkeleton() {
  return (
    <div className="bg-white shadow-lg rounded-lg p-8">
      <div className="text-center">
        <div className="w-16 h-16 bg-gray-200 rounded-full mx-auto mb-4 animate-pulse" />
        <div className="h-6 bg-gray-200 rounded mb-2 animate-pulse" />
        <div className="h-4 bg-gray-200 rounded mb-4 animate-pulse" />
        <div className="space-y-2">
          <div className="h-4 bg-gray-200 rounded animate-pulse" />
          <div className="h-4 bg-gray-200 rounded animate-pulse" />
          <div className="h-4 bg-gray-200 rounded animate-pulse" />
        </div>
      </div>
    </div>
  );
}