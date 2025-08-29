export interface ApiError {
  message: string
  code?: string
  statusCode?: number
  details?: any
}

export class ApiErrorHandler {
  static getErrorMessage(error: any): string {
    // Handle fetch errors
    if (error instanceof TypeError && error.message.includes('fetch')) {
      return '네트워크 연결을 확인해주세요'
    }

    // Handle API response errors
    if (error?.response) {
      const status = error.response.status
      const data = error.response.data

      switch (status) {
        case 400:
          return data?.error || '잘못된 요청입니다'
        case 401:
          return '로그인이 필요합니다'
        case 403:
          return '접근 권한이 없습니다'
        case 404:
          return '요청한 리소스를 찾을 수 없습니다'
        case 409:
          return data?.error || '이미 존재하는 데이터입니다'
        case 429:
          return '요청이 너무 많습니다. 잠시 후 다시 시도해주세요'
        case 500:
          return '서버 오류가 발생했습니다'
        default:
          return data?.error || '알 수 없는 오류가 발생했습니다'
      }
    }

    // Handle parsed error objects
    if (error?.error) {
      return error.error
    }

    // Handle string errors
    if (typeof error === 'string') {
      return error
    }

    // Handle Error objects
    if (error instanceof Error) {
      return error.message
    }

    return '알 수 없는 오류가 발생했습니다'
  }

  static async handleApiResponse(response: Response) {
    if (!response.ok) {
      let errorData: any
      
      try {
        errorData = await response.json()
      } catch {
        errorData = { error: `HTTP ${response.status}` }
      }

      const apiError: ApiError = {
        message: errorData.error || `HTTP ${response.status}`,
        statusCode: response.status,
        details: errorData.details
      }

      throw apiError
    }

    return response.json()
  }

  static createUserFriendlyMessage(error: any): { title: string; message?: string } {
    const errorMessage = this.getErrorMessage(error)
    
    // Rate limiting
    if (error?.statusCode === 429 || errorMessage.includes('요청이 너무 많습니다')) {
      return {
        title: '요청 제한',
        message: '시간당 사이트 생성 횟수를 초과했습니다. 잠시 후 다시 시도해주세요.'
      }
    }

    // Authentication errors
    if (error?.statusCode === 401 || errorMessage.includes('로그인')) {
      return {
        title: '인증 필요',
        message: '로그인 후 다시 시도해주세요.'
      }
    }

    // Validation errors
    if (error?.statusCode === 400 || errorMessage.includes('잘못된')) {
      return {
        title: '입력 오류',
        message: errorMessage
      }
    }

    // Network errors
    if (errorMessage.includes('네트워크')) {
      return {
        title: '연결 오류',
        message: '인터넷 연결을 확인하고 다시 시도해주세요.'
      }
    }

    // Server errors
    if (error?.statusCode >= 500) {
      return {
        title: '서버 오류',
        message: '일시적인 서버 문제가 발생했습니다. 잠시 후 다시 시도해주세요.'
      }
    }

    // Generic error
    return {
      title: '오류 발생',
      message: errorMessage
    }
  }
}

// Utility function for making API calls with error handling
export async function apiCall<T>(
  url: string, 
  options: RequestInit = {}
): Promise<T> {
  try {
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    })

    return await ApiErrorHandler.handleApiResponse(response)
  } catch (error) {
    throw error
  }
}