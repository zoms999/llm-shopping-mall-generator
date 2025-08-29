'use client';

import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { MapPin, AlertTriangle } from 'lucide-react';

interface Address {
  id: string;
  type: 'SHIPPING' | 'RETURN';
  name: string;
  address: string;
  detailAddress: string;
  postalCode: string;
  phone: string;
  isDefault: boolean;
}

interface DeleteAddressDialogProps {
  address: Address;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteAddressDialog({ address, onConfirm, onCancel }: DeleteAddressDialogProps) {
  const addressTypeText = address.type === 'SHIPPING' ? '출고지' : '반품지';

  return (
    <AlertDialog open={true} onOpenChange={onCancel}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-500" />
            주소 삭제 확인
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <p>다음 주소를 삭제하시겠습니까?</p>
              
              <div className="bg-gray-50 p-3 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <MapPin className="w-4 h-4 text-gray-500" />
                  <span className="font-medium">{address.name}</span>
                  <span className="text-sm text-gray-500">({addressTypeText})</span>
                  {address.isDefault && (
                    <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                      기본 주소
                    </span>
                  )}
                </div>
                <div className="text-sm text-gray-600 space-y-1">
                  <div>({address.postalCode}) {address.address}</div>
                  <div>{address.detailAddress}</div>
                  <div>{address.phone}</div>
                </div>
              </div>

              <div className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                <p className="font-medium mb-1">⚠️ 주의사항</p>
                <ul className="space-y-1 text-xs">
                  <li>• 삭제된 주소는 복구할 수 없습니다</li>
                  {address.isDefault && (
                    <li>• 기본 주소를 삭제하면 다른 주소를 기본으로 설정해야 합니다</li>
                  )}
                  <li>• 진행 중인 주문에는 영향을 주지 않습니다</li>
                </ul>
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>
            취소
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
          >
            삭제
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}