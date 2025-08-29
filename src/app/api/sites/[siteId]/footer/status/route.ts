import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-config';
import { checkFooterUpdateStatus } from '@/lib/footer-auto-updater';

/**
 * 푸터 업데이트 상태 조회 API
 * GET /api/sites/[siteId]/footer/status
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { siteId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: '인증이 필요합니다' },
        { status: 401 }
      );
    }

    const { siteId } = params;

    // 사이트 접근 권한 확인은 checkFooterUpdateStatus 함수 내에서 처리됨
    const status = await checkFooterUpdateStatus(siteId);

    return NextResponse.json({
      success: true,
      status,
    });

  } catch (error) {
    console.error('푸터 상태 조회 오류:', error);
    return NextResponse.json(
      { 
        error: '푸터 상태 조회에 실패했습니다',
        details: error instanceof Error ? error.message : '알 수 없는 오류'
      },
      { status: 500 }
    );
  }
}