'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';

export interface UserPermissions {
  canManageProducts: boolean;
  canManageOrders: boolean;
  canManageSettings: boolean;
  canManageAdmins: boolean;
}

export interface PermissionData {
  isOwner: boolean;
  isAdmin: boolean;
  permissions: UserPermissions;
  role: 'OWNER' | 'ADMIN' | null;
}

interface UsePermissionsResult {
  permissions: PermissionData | null;
  loading: boolean;
  error: string | null;
  hasPermission: (permission: keyof UserPermissions) => boolean;
  isOwner: boolean;
  isAdmin: boolean;
  refetch: () => Promise<void>;
}

export function usePermissions(siteId: string): UsePermissionsResult {
  const { data: session, status } = useSession();
  const [permissions, setPermissions] = useState<PermissionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPermissions = async () => {
    if (!session || !siteId) {
      setPermissions(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`/api/sites/${siteId}/permissions`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '권한 정보를 불러올 수 없습니다');
      }

      setPermissions(data.permissions);
    } catch (err) {
      setError(err instanceof Error ? err.message : '권한 정보를 불러오는 중 오류가 발생했습니다');
      setPermissions(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === 'loading') return;
    fetchPermissions();
  }, [session, siteId, status]);

  const hasPermission = (permission: keyof UserPermissions): boolean => {
    if (!permissions) return false;
    if (permissions.isOwner) return true;
    return permissions.permissions[permission] === true;
  };

  return {
    permissions,
    loading: loading || status === 'loading',
    error,
    hasPermission,
    isOwner: permissions?.isOwner || false,
    isAdmin: permissions?.isAdmin || false,
    refetch: fetchPermissions,
  };
}

// 특정 권한이 필요한 컴포넌트를 감싸는 HOC
export function withPermission<P extends object>(
  Component: React.ComponentType<P>,
  requiredPermission: keyof UserPermissions,
  fallback?: React.ComponentType<P>
) {
  return function PermissionWrapper(props: P & { siteId: string }) {
    const { hasPermission, loading } = usePermissions(props.siteId);

    if (loading) {
      return (
        <div className="flex items-center justify-center p-4">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
        </div>
      );
    }

    if (!hasPermission(requiredPermission)) {
      if (fallback) {
        const FallbackComponent = fallback;
        return <FallbackComponent {...props} />;
      }
      
      return (
        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
          <div className="flex">
            <div className="text-yellow-400 mr-3">⚠️</div>
            <div>
              <h4 className="font-medium text-yellow-800">권한 부족</h4>
              <p className="text-sm text-yellow-700 mt-1">
                이 기능을 사용하려면 추가 권한이 필요합니다.
              </p>
            </div>
          </div>
        </div>
      );
    }

    return <Component {...props} />;
  };
}

// 소유자만 접근 가능한 컴포넌트를 감싸는 HOC
export function withOwnerOnly<P extends object>(
  Component: React.ComponentType<P>,
  fallback?: React.ComponentType<P>
) {
  return function OwnerOnlyWrapper(props: P & { siteId: string }) {
    const { isOwner, loading } = usePermissions(props.siteId);

    if (loading) {
      return (
        <div className="flex items-center justify-center p-4">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
        </div>
      );
    }

    if (!isOwner) {
      if (fallback) {
        const FallbackComponent = fallback;
        return <FallbackComponent {...props} />;
      }
      
      return (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <div className="text-red-400 mr-3">🔒</div>
            <div>
              <h4 className="font-medium text-red-800">소유자 전용</h4>
              <p className="text-sm text-red-700 mt-1">
                이 기능은 사이트 소유자만 사용할 수 있습니다.
              </p>
            </div>
          </div>
        </div>
      );
    }

    return <Component {...props} />;
  };
}