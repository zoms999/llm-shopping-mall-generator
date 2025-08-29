// 주소 검증 유틸리티

export interface AddressSearchResult {
  address: string;
  postalCode: string;
  roadAddress?: string;
  jibunAddress?: string;
}

// 우편번호 형식 검증
export function validatePostalCode(postalCode: string): boolean {
  return /^\d{5}$/.test(postalCode);
}

// 전화번호 형식 검증
export function validatePhoneNumber(phone: string): boolean {
  return /^01[0-9]-\d{3,4}-\d{4}$/.test(phone);
}

// 주소 검색 API (카카오 주소 검색 API 사용 예시)
export async function searchAddress(query: string): Promise<AddressSearchResult[]> {
  try {
    // 실제 구현에서는 카카오 주소 검색 API나 다른 주소 API를 사용
    // 여기서는 기본적인 구조만 제공
    
    if (!process.env.KAKAO_REST_API_KEY) {
      console.warn('KAKAO_REST_API_KEY가 설정되지 않았습니다. 주소 검색 기능이 제한됩니다.');
      return [];
    }

    const response = await fetch(
      `https://dapi.kakao.com/v2/local/search/address.json?query=${encodeURIComponent(query)}`,
      {
        headers: {
          Authorization: `KakaoAK ${process.env.KAKAO_REST_API_KEY}`,
        },
      }
    );

    if (!response.ok) {
      throw new Error('주소 검색 API 호출 실패');
    }

    const data = await response.json();
    
    return data.documents.map((doc: any) => ({
      address: doc.address_name,
      postalCode: doc.address?.zip_code || '',
      roadAddress: doc.road_address?.address_name,
      jibunAddress: doc.address?.address_name,
    }));
  } catch (error) {
    console.error('주소 검색 오류:', error);
    return [];
  }
}

// 우편번호로 주소 검증
export async function validateAddressByPostalCode(
  address: string, 
  postalCode: string
): Promise<boolean> {
  try {
    if (!validatePostalCode(postalCode)) {
      return false;
    }

    // 실제 구현에서는 우편번호 검증 API를 사용
    // 여기서는 기본적인 형식 검증만 수행
    return true;
  } catch (error) {
    console.error('주소 검증 오류:', error);
    return false;
  }
}