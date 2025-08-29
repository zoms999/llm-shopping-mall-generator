import { NextRequest, NextResponse } from 'next/server';

// 주소 검색 API 엔드포인트
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    if (!query || query.trim().length < 2) {
      return NextResponse.json(
        { error: '검색어는 2자 이상 입력해주세요' },
        { status: 400 }
      );
    }

    // 실제 환경에서는 다음과 같은 주소 검색 API를 사용할 수 있습니다:
    // 1. 카카오 주소 검색 API
    // 2. 네이버 지도 API
    // 3. 우편번호 서비스 API
    // 4. Daum 우편번호 서비스

    // 개발/테스트용 모의 데이터
    const mockResults = [
      {
        address: '서울특별시 강남구 테헤란로 152',
        roadAddress: '서울특별시 강남구 테헤란로 152',
        jibunAddress: '서울특별시 강남구 역삼동 737',
        postalCode: '06236'
      },
      {
        address: '서울특별시 강남구 테헤란로 154',
        roadAddress: '서울특별시 강남구 테헤란로 154',
        jibunAddress: '서울특별시 강남구 역삼동 738',
        postalCode: '06236'
      },
      {
        address: '서울특별시 강남구 테헤란로 156',
        roadAddress: '서울특별시 강남구 테헤란로 156',
        jibunAddress: '서울특별시 강남구 역삼동 739',
        postalCode: '06236'
      }
    ];

    // 검색어와 일치하는 결과 필터링 (실제로는 외부 API 호출)
    const filteredResults = mockResults.filter(result =>
      result.address.includes(query) ||
      result.roadAddress?.includes(query) ||
      result.jibunAddress?.includes(query)
    );

    return NextResponse.json({
      success: true,
      results: filteredResults,
      total: filteredResults.length
    });

  } catch (error) {
    console.error('주소 검색 API 오류:', error);
    return NextResponse.json(
      { error: '주소 검색 중 오류가 발생했습니다' },
      { status: 500 }
    );
  }
}

// 실제 카카오 주소 검색 API 사용 예시 (주석 처리)
/*
async function searchAddressWithKakao(query: string) {
  const KAKAO_API_KEY = process.env.KAKAO_REST_API_KEY;
  
  if (!KAKAO_API_KEY) {
    throw new Error('카카오 API 키가 설정되지 않았습니다');
  }

  const response = await fetch(
    `https://dapi.kakao.com/v2/local/search/address.json?query=${encodeURIComponent(query)}`,
    {
      headers: {
        'Authorization': `KakaoAK ${KAKAO_API_KEY}`
      }
    }
  );

  if (!response.ok) {
    throw new Error('카카오 주소 검색 API 호출 실패');
  }

  const data = await response.json();
  
  return data.documents.map((doc: any) => ({
    address: doc.address_name,
    roadAddress: doc.road_address?.address_name,
    jibunAddress: doc.address?.address_name,
    postalCode: doc.address?.zip_code || doc.road_address?.zone_no
  }));
}
*/