'use client';

import { ProductManagement } from '@/components/products/ProductManagement';

interface ProductTabProps {
  site: any;
  onSiteUpdate: (site: any) => void;
}

export function ProductTab({ site }: ProductTabProps) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold">상품 관리</h3>
        <p className="text-sm text-gray-600">사이트에 표시될 상품을 등록하고 관리합니다</p>
      </div>
      
      <ProductManagement siteId={site.id} />
    </div>
  );
}