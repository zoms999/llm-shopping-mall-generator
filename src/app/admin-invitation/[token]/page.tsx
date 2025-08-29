'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';

interface InvitationData {
  id: string;
  email: string;
  permissions: {
    canManageProducts: boolean;
    canManageOrders: boolean;
    canManageSettings: boolean;
    canManageAdmins: boolean;
  };
  site: {
    id: string;
    name: string;
    slug: string;
  };
  inviter: {
    email: string;
  };
  expiresAt: string;
  createdAt: string;
}

export default function AdminInvitationPage({
  params,
}: {
  params: { token: string };
}) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [invitation, setInvitation] = useState<InvitationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (status === 'loading') return;

    if (!session) {
      router.push(`/login?callbackUrl=${encodeURIComponent(window.location.href)}`);
      return;
    }

    fetchInvitation();
  }, [session, status, params.token]);

  const fetchInvitation = async () => {
    try {
      const response = await fetch(`/api/admin-invitations/${params.token}`);
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || '초대 정보를 불러올 수 없습니다');
        return;
      }

      setInvitation(data.invitation);
    } catch (err) {
      setError('초대 정보를 불러오는 중 오류가 발생했습니다');
    } finally {
      setLoading(false);
    }
  };

  const acceptInvitation = async () => {
    if (!invitation) return;

    setAccepting(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin-invitations/${params.token}/accept`, {
        method: 'POST',
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || '초대 수락 중 오류가 발생했습니다');
        return;
      }

      setSuccess(true);
      
      // 3초 후 대시보드로 리디렉션
      setTimeout(() => {
        router.push('/dashboard');
      }, 3000);
    } catch (err) {
      setError('초대 수락 중 오류가 발생했습니다');
    } finally {
      setAccepting(false);
    }
  };

  const getPermissionText = (permissions: InvitationData['permissions']) => {
    const permissionList = [];
    if (permissions.canManageProducts) permissionList.push('상품 관리');
    if (permissions.canManageOrders) permissionList.push('주문 관리');
    if (permissions.canManageSettings) permissionList.push('사이트 설정');
    if (permissions.canManageAdmins) permissionList.push('관리자 관리');
    
    return permissionList.length > 0 ? permissionList.join(', ') : '기본 권한';
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">초대 정보를 확인하고 있습니다...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-lg text-center">
          <div className="text-red-500 text-5xl mb-4">⚠️</div>
          <h1 className="text-2xl font-bold text-gray-900 mb-4">초대 오류</h1>
          <p className="text-gray-600 mb-6">{error}</p>
          <Link
            href="/dashboard"
            className="inline-block bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 transition-colors"
          >
            대시보드로 돌아가기
          </Link>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-lg text-center">
          <div className="text-green-500 text-5xl mb-4">✅</div>
          <h1 className="text-2xl font-bold text-gray-900 mb-4">초대 수락 완료!</h1>
          <p className="text-gray-600 mb-6">
            관리자 권한이 성공적으로 부여되었습니다.
            <br />
            잠시 후 대시보드로 이동합니다.
          </p>
          <Link
            href="/dashboard"
            className="inline-block bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 transition-colors"
          >
            지금 대시보드로 이동
          </Link>
        </div>
      </div>
    );
  }

  if (!invitation) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">초대 정보를 불러오는 중...</p>
        </div>
      </div>
    );
  }

  // 이메일 불일치 확인
  const emailMismatch = session?.user?.email !== invitation.email;

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="bg-white p-8 rounded-lg shadow-lg">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">관리자 초대</h1>
            <p className="text-gray-600">사이트 관리자 권한을 받으시겠습니까?</p>
          </div>

          <div className="space-y-6">
            <div className="bg-blue-50 p-4 rounded-md">
              <h3 className="font-semibold text-blue-900 mb-2">초대 정보</h3>
              <div className="space-y-2 text-sm">
                <div>
                  <span className="font-medium text-blue-800">사이트:</span>
                  <span className="ml-2 text-blue-700">{invitation.site.name}</span>
                </div>
                <div>
                  <span className="font-medium text-blue-800">초대자:</span>
                  <span className="ml-2 text-blue-700">{invitation.inviter.email}</span>
                </div>
                <div>
                  <span className="font-medium text-blue-800">권한:</span>
                  <span className="ml-2 text-blue-700">{getPermissionText(invitation.permissions)}</span>
                </div>
                <div>
                  <span className="font-medium text-blue-800">만료일:</span>
                  <span className="ml-2 text-blue-700">
                    {new Date(invitation.expiresAt).toLocaleDateString('ko-KR', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            </div>

            {emailMismatch && (
              <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-md">
                <div className="flex">
                  <div className="text-yellow-400 mr-3">⚠️</div>
                  <div>
                    <h4 className="font-medium text-yellow-800">이메일 불일치</h4>
                    <p className="text-sm text-yellow-700 mt-1">
                      초대받은 이메일({invitation.email})과 현재 로그인한 계정({session?.user?.email})이 다릅니다.
                      <br />
                      올바른 계정으로 로그인해주세요.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex space-x-4">
              <button
                onClick={acceptInvitation}
                disabled={accepting || emailMismatch}
                className={`flex-1 py-2 px-4 rounded-md font-medium transition-colors ${
                  accepting || emailMismatch
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {accepting ? '수락 중...' : '초대 수락'}
              </button>
              <Link
                href="/dashboard"
                className="flex-1 py-2 px-4 border border-gray-300 rounded-md font-medium text-gray-700 hover:bg-gray-50 transition-colors text-center"
              >
                취소
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}