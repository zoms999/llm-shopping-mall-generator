import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  validateFileUpload,
  scanForMaliciousContent,
  sanitizeImage,
  generateFileHash,
  FILE_SECURITY_CONFIG
} from '@/lib/file-security';
import {
  encryptSensitiveData,
  decryptSensitiveData,
  maskCardNumber,
  validatePaymentData,
  verifyPaymentIntegrity,
  validatePCICompliance
} from '@/lib/payment-security';
import {
  validateAdminPermission,
  validateMultiplePermissions,
  logSecurityEvent
} from '@/lib/security';
import {
  checkComprehensiveRateLimit,
  checkBurstProtection,
  BurstProtectionRateLimiter
} from '@/lib/rate-limit';
import { prisma } from '@/lib/prisma';

// Mock dependencies
vi.mock('@/lib/prisma', () => ({
  prisma: {
    site: {
      findFirst: vi.fn(),
    },
    siteAdmin: {
      findFirst: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
  },
}));

vi.mock('sharp', () => ({
  default: vi.fn(() => ({
    metadata: vi.fn().mockResolvedValue({
      width: 100,
      height: 100,
      format: 'png'
    }),
    rotate: vi.fn().mockReturnThis(),
    withMetadata: vi.fn().mockReturnThis(),
    resize: vi.fn().mockReturnThis(),
    png: vi.fn().mockReturnThis(),
    jpeg: vi.fn().mockReturnThis(),
    webp: vi.fn().mockReturnThis(),
    toBuffer: vi.fn().mockResolvedValue(Buffer.from('processed-image-data'))
  }))
}));

describe('File Security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('validateFileUpload', () => {
    it('유효한 이미지 파일을 성공적으로 검증해야 함', async () => {
      const mockFile = new File(['image-data'], 'test.png', { type: 'image/png' });
      Object.defineProperty(mockFile, 'size', { value: 1024 * 1024 }); // 1MB

      const result = await validateFileUpload(mockFile, 'image');

      expect(result.success).toBe(true);
      expect(result.sanitizedBuffer).toBeDefined();
      expect(result.metadata).toBeDefined();
    });

    it('허용되지 않는 파일 타입을 거부해야 함', async () => {
      const mockFile = new File(['script-data'], 'malicious.php', { type: 'application/php' });

      const result = await validateFileUpload(mockFile, 'image');

      expect(result.success).toBe(false);
      expect(result.error).toContain('지원되지 않는 파일 형식');
    });

    it('파일 크기 제한을 초과하면 거부해야 함', async () => {
      const mockFile = new File(['large-data'], 'large.png', { type: 'image/png' });
      Object.defineProperty(mockFile, 'size', { value: 20 * 1024 * 1024 }); // 20MB

      const result = await validateFileUpload(mockFile, 'image');

      expect(result.success).toBe(false);
      expect(result.error).toContain('파일 크기가 너무 큽니다');
    });
  });

  describe('scanForMaliciousContent', () => {
    it('PHP 코드가 포함된 파일을 감지해야 함', () => {
      const maliciousBuffer = Buffer.from('<?php echo "malicious code"; ?>');

      const result = scanForMaliciousContent(maliciousBuffer);

      expect(result.safe).toBe(false);
      expect(result.threat).toContain('악성 코드 패턴이 감지');
    });

    it('JavaScript 코드가 포함된 파일을 감지해야 함', () => {
      const maliciousBuffer = Buffer.from('<script>alert("xss")</script>');

      const result = scanForMaliciousContent(maliciousBuffer);

      expect(result.safe).toBe(false);
      expect(result.threat).toContain('악성 코드 패턴이 감지');
    });

    it('안전한 이미지 파일을 통과시켜야 함', () => {
      // PNG 시그니처로 시작하는 안전한 이미지 데이터
      const safeBuffer = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, ...Array(100).fill(0)]);

      const result = scanForMaliciousContent(safeBuffer);

      expect(result.safe).toBe(true);
    });
  });

  describe('generateFileHash', () => {
    it('동일한 파일에 대해 동일한 해시를 생성해야 함', () => {
      const buffer = Buffer.from('test-file-content');

      const hash1 = generateFileHash(buffer);
      const hash2 = generateFileHash(buffer);

      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64); // SHA-256 해시 길이
    });

    it('다른 파일에 대해 다른 해시를 생성해야 함', () => {
      const buffer1 = Buffer.from('file-content-1');
      const buffer2 = Buffer.from('file-content-2');

      const hash1 = generateFileHash(buffer1);
      const hash2 = generateFileHash(buffer2);

      expect(hash1).not.toBe(hash2);
    });
  });
});

describe('Payment Security', () => {
  describe('encryptSensitiveData and decryptSensitiveData', () => {
    it('데이터를 암호화하고 복호화할 수 있어야 함', () => {
      const originalData = '4111111111111111'; // 테스트 카드 번호
      const encryptionKey = 'test-encryption-key-32-characters';

      const encrypted = encryptSensitiveData(originalData, encryptionKey);
      const decrypted = decryptSensitiveData(encrypted, encryptionKey);

      expect(decrypted).toBe(originalData);
      expect(encrypted.encryptedData).not.toBe(originalData);
    });

    it('잘못된 키로 복호화하면 실패해야 함', () => {
      const originalData = '4111111111111111';
      const correctKey = 'correct-key-32-characters-long';
      const wrongKey = 'wrong-key-32-characters-long-xx';

      const encrypted = encryptSensitiveData(originalData, correctKey);

      expect(() => {
        decryptSensitiveData(encrypted, wrongKey);
      }).toThrow();
    });
  });

  describe('maskCardNumber', () => {
    it('카드 번호를 올바르게 마스킹해야 함', () => {
      const cardNumber = '4111111111111111';
      const masked = maskCardNumber(cardNumber);

      expect(masked).toBe('411111******1111');
    });

    it('짧은 카드 번호는 완전히 마스킹해야 함', () => {
      const shortNumber = '1234';
      const masked = maskCardNumber(shortNumber);

      expect(masked).toBe('****');
    });
  });

  describe('validatePaymentData', () => {
    it('유효한 결제 데이터를 검증해야 함', () => {
      const paymentData = {
        cardNumber: '4111111111111111',
        cvv: '123',
        expiryDate: '12/25',
        cardHolderName: 'John Doe',
        amount: 10000
      };

      const result = validatePaymentData(paymentData);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.sanitizedData).toBeDefined();
    });

    it('유효하지 않은 카드 번호를 거부해야 함', () => {
      const paymentData = {
        cardNumber: '1234567890123456', // 유효하지 않은 Luhn 체크섬
        cvv: '123',
        expiryDate: '12/25'
      };

      const result = validatePaymentData(paymentData);

      expect(result.valid).toBe(false);
      expect(result.errors.some(error => error.includes('유효하지 않은 카드 번호'))).toBe(true);
    });

    it('만료된 카드를 거부해야 함', () => {
      const paymentData = {
        cardNumber: '4111111111111111',
        cvv: '123',
        expiryDate: '01/20' // 과거 날짜
      };

      const result = validatePaymentData(paymentData);

      expect(result.valid).toBe(false);
      expect(result.errors.some(error => error.includes('만료일이 유효하지 않습니다'))).toBe(true);
    });
  });

  describe('verifyPaymentIntegrity', () => {
    it('유효한 서명을 검증해야 함', () => {
      const paymentData = { amount: 10000, currency: 'KRW' };
      const secretKey = 'test-secret-key';
      
      // 올바른 서명 생성
      const normalizedData = JSON.stringify(paymentData, Object.keys(paymentData).sort());
      const crypto = require('crypto');
      const validSignature = crypto.createHash('sha256')
        .update(normalizedData + secretKey)
        .digest('hex');

      const result = verifyPaymentIntegrity(paymentData, validSignature, secretKey);

      expect(result).toBe(true);
    });

    it('잘못된 서명을 거부해야 함', () => {
      const paymentData = { amount: 10000, currency: 'KRW' };
      const secretKey = 'test-secret-key';
      const invalidSignature = 'invalid-signature';

      const result = verifyPaymentIntegrity(paymentData, invalidSignature, secretKey);

      expect(result).toBe(false);
    });
  });

  describe('validatePCICompliance', () => {
    it('PCI DSS 준수 상태를 확인해야 함', () => {
      // 환경 변수 설정
      process.env.PAYMENT_ENCRYPTION_KEY = 'secure-encryption-key-for-testing';
      process.env.NODE_ENV = 'development';

      const result = validatePCICompliance();

      expect(result).toHaveProperty('compliant');
      expect(result).toHaveProperty('issues');
      expect(result).toHaveProperty('recommendations');
      expect(Array.isArray(result.issues)).toBe(true);
      expect(Array.isArray(result.recommendations)).toBe(true);
    });
  });
});

describe('Enhanced Admin Permission System', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('validateAdminPermission', () => {
    it('사이트 소유자에게 모든 권한을 부여해야 함', async () => {
      (prisma.site.findFirst as any).mockResolvedValue({
        id: 'site-1',
        ownerId: 'user-1'
      });

      const result = await validateAdminPermission('site-1', 'user-1');

      expect(result.success).toBe(true);
      expect(result.role).toBe('owner');
      expect(result.permissions?.canManageProducts).toBe(true);
      expect(result.permissions?.canManageOrders).toBe(true);
      expect(result.permissions?.canManageSettings).toBe(true);
      expect(result.permissions?.canManageAdmins).toBe(true);
    });

    it('관리자의 특정 권한을 확인해야 함', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(null);
      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'admin-1',
        role: 'admin',
        permissions: {
          canManageProducts: true,
          canManageOrders: false,
          canManageSettings: false,
          canManageAdmins: false
        },
        user: { id: 'user-2', email: 'admin@example.com' }
      });

      const result = await validateAdminPermission('site-1', 'user-2', 'canManageProducts');

      expect(result.success).toBe(true);
      expect(result.role).toBe('admin');
      expect(result.permissions?.canManageProducts).toBe(true);
    });

    it('권한이 없는 사용자를 거부해야 함', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(null);
      (prisma.siteAdmin.findFirst as any).mockResolvedValue(null);

      const result = await validateAdminPermission('site-1', 'user-3');

      expect(result.success).toBe(false);
      expect(result.error).toContain('접근 권한이 없습니다');
      expect(result.statusCode).toBe(403);
    });

    it('필요한 권한이 없는 관리자를 거부해야 함', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(null);
      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'admin-1',
        role: 'admin',
        permissions: {
          canManageProducts: false,
          canManageOrders: true,
          canManageSettings: false,
          canManageAdmins: false
        },
        user: { id: 'user-2', email: 'admin@example.com' }
      });

      const result = await validateAdminPermission('site-1', 'user-2', 'canManageProducts');

      expect(result.success).toBe(false);
      expect(result.error).toContain('canManageProducts 권한이 필요합니다');
      expect(result.statusCode).toBe(403);
    });
  });

  describe('validateMultiplePermissions', () => {
    it('여러 권한을 동시에 확인해야 함', async () => {
      (prisma.site.findFirst as any).mockResolvedValue({
        id: 'site-1',
        ownerId: 'user-1'
      });

      const result = await validateMultiplePermissions(
        'site-1', 
        'user-1', 
        ['canManageProducts', 'canManageOrders']
      );

      expect(result.success).toBe(true);
      expect(result.role).toBe('owner');
    });

    it('일부 권한이 없으면 거부해야 함', async () => {
      (prisma.site.findFirst as any).mockResolvedValue(null);
      (prisma.siteAdmin.findFirst as any).mockResolvedValue({
        id: 'admin-1',
        role: 'admin',
        permissions: {
          canManageProducts: true,
          canManageOrders: false,
          canManageSettings: false,
          canManageAdmins: false
        },
        user: { id: 'user-2', email: 'admin@example.com' }
      });

      const result = await validateMultiplePermissions(
        'site-1', 
        'user-2', 
        ['canManageProducts', 'canManageOrders']
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('canManageOrders');
    });
  });
});

describe('Enhanced Rate Limiting', () => {
  describe('checkBurstProtection', () => {
    it('정상적인 요청을 허용해야 함', () => {
      const result = checkBurstProtection('user-1');

      expect(result.allowed).toBe(true);
    });

    it('버스트 공격을 감지하고 차단해야 함', () => {
      const userId = 'burst-user';
      
      // 10번의 빠른 요청 (버스트 한계)
      for (let i = 0; i < 10; i++) {
        checkBurstProtection(userId);
      }
      
      // 11번째 요청은 차단되어야 함
      const result = checkBurstProtection(userId);

      expect(result.allowed).toBe(false);
      expect(result.error).toContain('너무 많은 요청');
    });
  });

  describe('BurstProtectionRateLimiter', () => {
    it('버스트 윈도우가 만료되면 요청을 다시 허용해야 함', () => {
      const limiter = new BurstProtectionRateLimiter();
      const userId = 'test-user';

      // 버스트 한계까지 요청
      for (let i = 0; i < 10; i++) {
        limiter.checkBurst(userId);
      }

      // 11번째 요청은 차단
      let result = limiter.checkBurst(userId);
      expect(result.allowed).toBe(false);

      // 시간을 앞당기기 위해 내부 상태 조작 (테스트용)
      (limiter as any).burstStore.set(userId, { 
        count: 1, 
        firstRequest: Date.now() - 11000 // 11초 전
      });

      // 새로운 요청은 허용되어야 함
      result = limiter.checkBurst(userId);
      expect(result.allowed).toBe(true);
    });
  });

  describe('checkComprehensiveRateLimit', () => {
    it('종합적인 레이트 리밋 검사를 수행해야 함', () => {
      const result = checkComprehensiveRateLimit('user-1', 'API_GENERAL');

      expect(result).toHaveProperty('allowed');
      expect(result).toHaveProperty('remaining');
      expect(result).toHaveProperty('resetTime');
      expect(result).toHaveProperty('burstProtection');
    });
  });
});

describe('Security Event Logging', () => {
  describe('logSecurityEvent', () => {
    it('보안 이벤트를 로깅해야 함', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await logSecurityEvent('user-1', 'file_upload', 'site:site-1', 'success', {
        filename: 'test.png',
        fileSize: 1024
      });

      expect(consoleSpy).toHaveBeenCalledWith(
        'Security audit log:',
        expect.objectContaining({
          userId: 'user-1',
          action: 'file_upload',
          resource: 'site:site-1',
          result: 'success'
        })
      );

      consoleSpy.mockRestore();
    });

    it('의심스러운 활동에 대해 경고를 발생시켜야 함', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      await logSecurityEvent('user-1', 'file_upload', 'site:site-1', 'denied', {
        reason: 'malicious_file'
      });

      expect(warnSpy).toHaveBeenCalledWith(
        'Security alert:',
        expect.objectContaining({
          result: 'denied'
        })
      );

      warnSpy.mockRestore();
    });
  });
});