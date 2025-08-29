import { createCipheriv, createDecipheriv, randomBytes, createHash, timingSafeEqual } from 'crypto';
import { z } from 'zod';

/**
 * PCI DSS 준수를 위한 결제 데이터 보안 모듈
 */

/**
 * 암호화 설정
 */
const ENCRYPTION_CONFIG = {
  algorithm: 'aes-256-gcm',
  keyLength: 32, // 256 bits
  ivLength: 16,  // 128 bits
  tagLength: 16, // 128 bits
  saltLength: 32 // 256 bits
} as const;

/**
 * 민감한 결제 데이터 타입
 */
export interface SensitivePaymentData {
  cardNumber?: string;
  cvv?: string;
  expiryDate?: string;
  cardHolderName?: string;
  bankAccount?: string;
  routingNumber?: string;
}

/**
 * 암호화된 데이터 구조
 */
export interface EncryptedData {
  encryptedData: string;
  iv: string;
  tag: string;
  salt: string;
}

/**
 * 결제 데이터 검증 스키마
 */
export const paymentDataSchemas = {
  cardNumber: z.string()
    .regex(/^\d{13,19}$/, '카드 번호는 13-19자리 숫자여야 합니다')
    .refine(validateLuhnAlgorithm, '유효하지 않은 카드 번호입니다'),
  
  cvv: z.string()
    .regex(/^\d{3,4}$/, 'CVV는 3-4자리 숫자여야 합니다'),
  
  expiryDate: z.string()
    .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, '만료일은 MM/YY 형식이어야 합니다')
    .refine(validateExpiryDate, '만료일이 유효하지 않습니다'),
  
  cardHolderName: z.string()
    .min(2, '카드 소유자 이름은 최소 2자 이상이어야 합니다')
    .max(50, '카드 소유자 이름은 최대 50자까지 입력 가능합니다')
    .regex(/^[a-zA-Z\s]+$/, '카드 소유자 이름은 영문자와 공백만 허용됩니다'),
  
  amount: z.number()
    .min(100, '최소 결제 금액은 100원입니다')
    .max(10000000, '최대 결제 금액은 1,000만원입니다'),
  
  currency: z.enum(['KRW', 'USD', 'EUR', 'JPY'])
};

/**
 * Luhn 알고리즘을 사용한 카드 번호 검증
 */
function validateLuhnAlgorithm(cardNumber: string): boolean {
  const digits = cardNumber.replace(/\D/g, '').split('').map(Number);
  let sum = 0;
  let isEven = false;

  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = digits[i];

    if (isEven) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }

    sum += digit;
    isEven = !isEven;
  }

  return sum % 10 === 0;
}

/**
 * 만료일 검증
 */
function validateExpiryDate(expiryDate: string): boolean {
  const [month, year] = expiryDate.split('/').map(Number);
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear() % 100;
  const currentMonth = currentDate.getMonth() + 1;

  // 과거 날짜 확인
  if (year < currentYear || (year === currentYear && month < currentMonth)) {
    return false;
  }

  // 너무 먼 미래 확인 (10년 후까지만 허용)
  if (year > currentYear + 10) {
    return false;
  }

  return true;
}

/**
 * 암호화 키 생성
 */
function deriveKey(password: string, salt: Buffer): Buffer {
  return createHash('pbkdf2')
    .update(password)
    .update(salt)
    .digest()
    .slice(0, ENCRYPTION_CONFIG.keyLength);
}

/**
 * 민감한 데이터 암호화
 */
export function encryptSensitiveData(
  data: string,
  encryptionKey?: string
): EncryptedData {
  try {
    // 환경 변수에서 암호화 키 가져오기 (없으면 기본값 사용 - 개발용)
    const masterKey = encryptionKey || process.env.PAYMENT_ENCRYPTION_KEY || 'default-dev-key-change-in-production';
    
    // 솔트 생성
    const salt = randomBytes(ENCRYPTION_CONFIG.saltLength);
    
    // 키 파생
    const key = deriveKey(masterKey, salt);
    
    // IV 생성
    const iv = randomBytes(ENCRYPTION_CONFIG.ivLength);
    
    // 암호화
    const cipher = createCipheriv(ENCRYPTION_CONFIG.algorithm, key, iv);
    let encrypted = cipher.update(data, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    // 인증 태그 가져오기
    const tag = cipher.getAuthTag();
    
    return {
      encryptedData: encrypted,
      iv: iv.toString('hex'),
      tag: tag.toString('hex'),
      salt: salt.toString('hex')
    };
  } catch (error) {
    console.error('Encryption error:', error);
    throw new Error('데이터 암호화에 실패했습니다');
  }
}

/**
 * 민감한 데이터 복호화
 */
export function decryptSensitiveData(
  encryptedData: EncryptedData,
  encryptionKey?: string
): string {
  try {
    const masterKey = encryptionKey || process.env.PAYMENT_ENCRYPTION_KEY || 'default-dev-key-change-in-production';
    
    // 버퍼로 변환
    const salt = Buffer.from(encryptedData.salt, 'hex');
    const iv = Buffer.from(encryptedData.iv, 'hex');
    const tag = Buffer.from(encryptedData.tag, 'hex');
    
    // 키 파생
    const key = deriveKey(masterKey, salt);
    
    // 복호화
    const decipher = createDecipheriv(ENCRYPTION_CONFIG.algorithm, key, iv);
    decipher.setAuthTag(tag);
    
    let decrypted = decipher.update(encryptedData.encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    console.error('Decryption error:', error);
    throw new Error('데이터 복호화에 실패했습니다');
  }
}

/**
 * 카드 번호 마스킹 (PCI DSS 요구사항)
 */
export function maskCardNumber(cardNumber: string): string {
  if (!cardNumber || cardNumber.length < 6) {
    return '****';
  }
  
  const cleaned = cardNumber.replace(/\D/g, '');
  const firstSix = cleaned.slice(0, 6);
  const lastFour = cleaned.slice(-4);
  const maskedMiddle = '*'.repeat(Math.max(0, cleaned.length - 10));
  
  return `${firstSix}${maskedMiddle}${lastFour}`;
}

/**
 * 민감한 데이터 로깅 방지
 */
export function sanitizeForLogging(data: any): any {
  const sensitiveFields = [
    'cardNumber', 'cvv', 'expiryDate', 'cardHolderName',
    'bankAccount', 'routingNumber', 'password', 'pin',
    'ssn', 'socialSecurityNumber', 'driverLicense'
  ];

  if (typeof data !== 'object' || data === null) {
    return data;
  }

  const sanitized = { ...data };

  for (const field of sensitiveFields) {
    if (field in sanitized) {
      if (field === 'cardNumber') {
        sanitized[field] = maskCardNumber(sanitized[field]);
      } else {
        sanitized[field] = '[REDACTED]';
      }
    }
  }

  // 중첩된 객체도 처리
  for (const key in sanitized) {
    if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitizeForLogging(sanitized[key]);
    }
  }

  return sanitized;
}

/**
 * 결제 데이터 검증
 */
export function validatePaymentData(data: any): {
  valid: boolean;
  errors: string[];
  sanitizedData?: any;
} {
  const errors: string[] = [];
  const sanitizedData: any = {};

  // 카드 번호 검증
  if (data.cardNumber) {
    const cardResult = paymentDataSchemas.cardNumber.safeParse(data.cardNumber);
    if (!cardResult.success) {
      errors.push(...cardResult.error.issues.map(issue => issue.message));
    } else {
      sanitizedData.cardNumber = cardResult.data;
    }
  }

  // CVV 검증
  if (data.cvv) {
    const cvvResult = paymentDataSchemas.cvv.safeParse(data.cvv);
    if (!cvvResult.success) {
      errors.push(...cvvResult.error.issues.map(issue => issue.message));
    } else {
      sanitizedData.cvv = cvvResult.data;
    }
  }

  // 만료일 검증
  if (data.expiryDate) {
    const expiryResult = paymentDataSchemas.expiryDate.safeParse(data.expiryDate);
    if (!expiryResult.success) {
      errors.push(...expiryResult.error.issues.map(issue => issue.message));
    } else {
      sanitizedData.expiryDate = expiryResult.data;
    }
  }

  // 카드 소유자 이름 검증
  if (data.cardHolderName) {
    const nameResult = paymentDataSchemas.cardHolderName.safeParse(data.cardHolderName);
    if (!nameResult.success) {
      errors.push(...nameResult.error.issues.map(issue => issue.message));
    } else {
      sanitizedData.cardHolderName = nameResult.data;
    }
  }

  // 금액 검증
  if (data.amount !== undefined) {
    const amountResult = paymentDataSchemas.amount.safeParse(data.amount);
    if (!amountResult.success) {
      errors.push(...amountResult.error.issues.map(issue => issue.message));
    } else {
      sanitizedData.amount = amountResult.data;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitizedData: errors.length === 0 ? sanitizedData : undefined
  };
}

/**
 * 결제 토큰 생성 (PCI DSS 토큰화)
 */
export function generatePaymentToken(
  cardNumber: string,
  merchantId: string
): string {
  // 실제 구현에서는 외부 토큰화 서비스를 사용해야 합니다
  const tokenData = `${merchantId}:${Date.now()}:${cardNumber.slice(-4)}`;
  const hash = createHash('sha256').update(tokenData).digest('hex');
  return `tok_${hash.slice(0, 24)}`;
}

/**
 * 결제 데이터 무결성 검증
 */
export function verifyPaymentIntegrity(
  paymentData: any,
  signature: string,
  secretKey: string
): boolean {
  try {
    // 결제 데이터를 정규화된 문자열로 변환
    const normalizedData = JSON.stringify(paymentData, Object.keys(paymentData).sort());
    
    // HMAC 서명 생성
    const expectedSignature = createHash('sha256')
      .update(normalizedData + secretKey)
      .digest('hex');
    
    // 타이밍 공격 방지를 위한 상수 시간 비교
    const signatureBuffer = Buffer.from(signature, 'hex');
    const expectedBuffer = Buffer.from(expectedSignature, 'hex');
    
    if (signatureBuffer.length !== expectedBuffer.length) {
      return false;
    }
    
    return timingSafeEqual(signatureBuffer, expectedBuffer);
  } catch (error) {
    console.error('Payment integrity verification error:', error);
    return false;
  }
}

/**
 * 결제 세션 보안 설정
 */
export const paymentSessionConfig = {
  // 세션 쿠키 설정
  cookie: {
    name: 'payment_session',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    maxAge: 15 * 60 * 1000, // 15분
    path: '/api/payments'
  },
  
  // CSRF 토큰 설정
  csrf: {
    tokenLength: 32,
    headerName: 'X-CSRF-Token',
    cookieName: 'csrf_token'
  }
};

/**
 * CSRF 토큰 생성
 */
export function generateCSRFToken(): string {
  return randomBytes(paymentSessionConfig.csrf.tokenLength).toString('hex');
}

/**
 * CSRF 토큰 검증
 */
export function verifyCSRFToken(token: string, expectedToken: string): boolean {
  if (!token || !expectedToken) {
    return false;
  }
  
  const tokenBuffer = Buffer.from(token, 'hex');
  const expectedBuffer = Buffer.from(expectedToken, 'hex');
  
  if (tokenBuffer.length !== expectedBuffer.length) {
    return false;
  }
  
  return timingSafeEqual(tokenBuffer, expectedBuffer);
}

/**
 * 결제 로그 보안 처리
 */
export function createSecurePaymentLog(
  paymentData: any,
  action: string,
  userId: string,
  result: 'success' | 'failure' | 'pending'
): any {
  return {
    timestamp: new Date().toISOString(),
    action,
    userId,
    result,
    amount: paymentData.amount,
    currency: paymentData.currency,
    paymentMethod: paymentData.paymentMethod,
    maskedCardNumber: paymentData.cardNumber ? maskCardNumber(paymentData.cardNumber) : undefined,
    transactionId: paymentData.transactionId,
    merchantId: paymentData.merchantId,
    // 민감한 데이터는 제외
    ip: paymentData.clientIp,
    userAgent: paymentData.userAgent
  };
}

/**
 * PCI DSS 준수 체크리스트 검증
 */
export function validatePCICompliance(): {
  compliant: boolean;
  issues: string[];
  recommendations: string[];
} {
  const issues: string[] = [];
  const recommendations: string[] = [];

  // 1. 암호화 키 확인
  if (!process.env.PAYMENT_ENCRYPTION_KEY || process.env.PAYMENT_ENCRYPTION_KEY === 'default-dev-key-change-in-production') {
    issues.push('결제 데이터 암호화 키가 설정되지 않았거나 기본값을 사용하고 있습니다');
    recommendations.push('PAYMENT_ENCRYPTION_KEY 환경 변수에 강력한 암호화 키를 설정하세요');
  }

  // 2. HTTPS 확인
  if (process.env.NODE_ENV === 'production' && process.env.NEXTAUTH_URL?.startsWith('http://')) {
    issues.push('프로덕션 환경에서 HTTP를 사용하고 있습니다');
    recommendations.push('HTTPS를 사용하도록 설정하세요');
  }

  // 3. 세션 보안 확인
  if (process.env.NODE_ENV === 'production' && !paymentSessionConfig.cookie.secure) {
    issues.push('프로덕션 환경에서 보안 쿠키가 비활성화되어 있습니다');
    recommendations.push('결제 세션 쿠키에 secure 플래그를 설정하세요');
  }

  // 4. 로깅 보안 확인
  recommendations.push('결제 관련 로그에서 민감한 데이터가 제외되는지 정기적으로 확인하세요');
  recommendations.push('결제 데이터 접근 로그를 모니터링하세요');
  recommendations.push('정기적으로 보안 취약점 스캔을 수행하세요');

  return {
    compliant: issues.length === 0,
    issues,
    recommendations
  };
}