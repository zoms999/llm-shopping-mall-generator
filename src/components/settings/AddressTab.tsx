'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Plus, MapPin, Phone, Edit, Trash2, Star } from 'lucide-react';
import { AddressForm } from './AddressForm';
import { DeleteAddressDialog } from './DeleteAddressDialog';
import { useToast } from '@/hooks/useToast';

interface Address {
  id: string;
  type: 'SHIPPING' | 'RETURN';
  name: string;
  address: string;
  detailAddress: string;
  postalCode: string;
  phone: string;
  isDefault: boolean;
  createdAt: string;
}

interface AddressTabProps {
  site: any;
  onSiteUpdate: (site: any) => void;
}

export function AddressTab({ site }: AddressTabProps) {
  const siteId = site.id;
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [deletingAddress, setDeletingAddress] = useState<Address | null>(null);
  const { showSuccess, showError } = useToast();

  // 주소 목록 조회
  const fetchAddresses = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/sites/${siteId}/addresses`);
      
      if (!response.ok) {
        throw new Error('주소 목록을 불러오는데 실패했습니다');
      }

      const data = await response.json();
      setAddresses(data.addresses);
    } catch (error) {
      console.error('주소 목록 조회 오류:', error);
      showError('주소 목록을 불러오는데 실패했습니다');
    } finally {
      setLoading(false);
    }
  }, [siteId]);

  useEffect(() => {
    fetchAddresses();
  }, [fetchAddresses]);

  // 기본 주소 설정
  const handleSetDefault = async (addressId: string) => {
    try {
      const response = await fetch(`/api/sites/${siteId}/addresses/${addressId}/set-default`, {
        method: 'PATCH',
      });

      if (!response.ok) {
        throw new Error('기본 주소 설정에 실패했습니다');
      }

      await fetchAddresses(); // 목록 새로고침
      showSuccess('기본 주소가 설정되었습니다');
    } catch (error) {
      console.error('기본 주소 설정 오류:', error);
      showError('기본 주소 설정에 실패했습니다');
    }
  };

  // 주소 삭제
  const handleDelete = async (address: Address) => {
    try {
      const response = await fetch(`/api/sites/${siteId}/addresses/${address.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('주소 삭제에 실패했습니다');
      }

      await fetchAddresses(); // 목록 새로고침
      showSuccess('주소가 삭제되었습니다');
      setDeletingAddress(null);
    } catch (error) {
      console.error('주소 삭제 오류:', error);
      showError('주소 삭제에 실패했습니다');
    }
  };

  // 폼 완료 처리
  const handleFormComplete = () => {
    setShowForm(false);
    setEditingAddress(null);
    fetchAddresses();
  };

  // 주소 타입별 분류
  const shippingAddresses = addresses.filter(addr => addr.type === 'SHIPPING');
  const returnAddresses = addresses.filter(addr => addr.type === 'RETURN');

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-gray-200 rounded animate-pulse" />
        <div className="h-32 bg-gray-200 rounded animate-pulse" />
        <div className="h-32 bg-gray-200 rounded animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">주소 관리</h3>
          <p className="text-sm text-gray-600">출고지와 반품지 주소를 관리합니다</p>
        </div>
        <Button onClick={() => setShowForm(true)} className="flex items-center gap-2">
          <Plus className="w-4 h-4" />
          새 주소 추가
        </Button>
      </div>

      {/* 출고지 주소 */}
      <div>
        <h4 className="text-md font-medium mb-3 flex items-center gap-2">
          <MapPin className="w-4 h-4" />
          출고지 주소
        </h4>
        {shippingAddresses.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-gray-500">
              등록된 출고지 주소가 없습니다
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {shippingAddresses.map((address) => (
              <AddressCard
                key={address.id}
                address={address}
                onEdit={() => setEditingAddress(address)}
                onDelete={() => setDeletingAddress(address)}
                onSetDefault={() => handleSetDefault(address.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* 반품지 주소 */}
      <div>
        <h4 className="text-md font-medium mb-3 flex items-center gap-2">
          <MapPin className="w-4 h-4" />
          반품지 주소
        </h4>
        {returnAddresses.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-gray-500">
              등록된 반품지 주소가 없습니다
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {returnAddresses.map((address) => (
              <AddressCard
                key={address.id}
                address={address}
                onEdit={() => setEditingAddress(address)}
                onDelete={() => setDeletingAddress(address)}
                onSetDefault={() => handleSetDefault(address.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* 주소 추가/편집 폼 */}
      {(showForm || editingAddress) && (
        <AddressForm
          siteId={siteId}
          address={editingAddress}
          onComplete={handleFormComplete}
          onCancel={() => {
            setShowForm(false);
            setEditingAddress(null);
          }}
        />
      )}

      {/* 삭제 확인 다이얼로그 */}
      {deletingAddress && (
        <DeleteAddressDialog
          address={deletingAddress}
          onConfirm={() => handleDelete(deletingAddress)}
          onCancel={() => setDeletingAddress(null)}
        />
      )}
    </div>
  );
}

// 주소 카드 컴포넌트
interface AddressCardProps {
  address: Address;
  onEdit: () => void;
  onDelete: () => void;
  onSetDefault: () => void;
}

function AddressCard({ address, onEdit, onDelete, onSetDefault }: AddressCardProps) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex justify-between items-start">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <h5 className="font-medium">{address.name}</h5>
              {address.isDefault && (
                <Badge variant="default" className="flex items-center gap-1">
                  <Star className="w-3 h-3" />
                  기본 주소
                </Badge>
              )}
            </div>
            <div className="space-y-1 text-sm text-gray-600">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                <span>({address.postalCode}) {address.address} {address.detailAddress}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4" />
                <span>{address.phone}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 ml-4">
            {!address.isDefault && (
              <Button
                variant="outline"
                size="sm"
                onClick={onSetDefault}
                className="text-xs"
              >
                기본 설정
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={onEdit}
              className="p-2"
            >
              <Edit className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onDelete}
              className="p-2 text-red-600 hover:text-red-700"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}