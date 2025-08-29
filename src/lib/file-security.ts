import { createHash } from 'crypto';
import sharp from 'sharp';

/**
 * 파일 보안 검증 결과
 */
export interface FileSecurityResult {
  success: boolean;
  error?: string;
  sanitizedBuffer?: Buffer;
  metadata?: {
    originalSize: number;
    processedSize: number;
    format: string;
    dimensions?: { width: number; height: number };
  };
}

/**
 * 허용된 파일 타입 및 설정
 */
export const FILE_SECURITY_CONFIG = {
  // 이미지 파일 설정
  images: {
    allowedMimeTypes: [
      'image/jpeg',
      'image/jpg', 
      'image/png',
      'image/webp',
      'image/gif'
    ],
    allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp', '.gif'],
    maxSize: 10 * 1024 * 1024, // 10MB
    maxDimensions: { width: 4000, height: 4000 },
    // 악성 파일 시그니처 (간단한 예시)
    maliciousSignatures: [
      Buffer.from('<?php', 'utf8'), // PHP 코드
      Buffer.from('<script', 'utf8'), // JavaScript
      Buffer.from('javascript:', 'utf8'), // JavaScript URL
      Buffer.from('data:text/html', 'utf8'), // HTML data URL
    ]
  },
  // 파비콘 전용 설정
  favicon: {
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'],
    maxSize: 2 * 1024 * 1024, // 2MB
    targetSize: { width: 32, height: 32 },
    outputFormat: 'png'
  },
  // OG 이미지 전용 설정
  ogImage: {
    allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'],
    maxSize: 5 * 1024 * 1024, // 5MB
    targetSize: { width: 1200, height: 630 },
    outputFormat: 'jpeg'
  }
} as const;

/**
 * 파일 타입 검증
 */
export function validateFileType(
  file: File, 
  allowedTypes: string[]
): { valid: boolean; error?: string } {
  // MIME 타입 검증
  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: `지원되지 않는 파일 형식입니다. 허용된 형식: ${allowedTypes.join(', ')}`
    };
  }

  // 파일 확장자 검증 (추가 보안)
  const extension = file.name.toLowerCase().split('.').pop();
  const allowedExtensions = FILE_SECURITY_CONFIG.images.allowedExtensions;
  
  if (!extension || !allowedExtensions.some(ext => ext.slice(1) === extension)) {
    return {
      valid: false,
      error: `지원되지 않는 파일 확장자입니다. 허용된 확장자: ${allowedExtensions.join(', ')}`
    };
  }

  return { valid: true };
}

/**
 * 파일 크기 검증
 */
export function validateFileSize(
  file: File, 
  maxSize: number
): { valid: boolean; error?: string } {
  if (file.size > maxSize) {
    const maxSizeMB = Math.round(maxSize / (1024 * 1024));
    return {
      valid: false,
      error: `파일 크기가 너무 큽니다. 최대 ${maxSizeMB}MB까지 업로드 가능합니다`
    };
  }

  return { valid: true };
}

/**
 * 악성 코드 시그니처 검사
 */
export function scanForMaliciousContent(buffer: Buffer): { safe: boolean; threat?: string } {
  const signatures = FILE_SECURITY_CONFIG.images.maliciousSignatures;
  
  for (const signature of signatures) {
    if (buffer.includes(signature)) {
      return {
        safe: false,
        threat: `악성 코드 패턴이 감지되었습니다: ${signature.toString()}`
      };
    }
  }

  // 추가 검사: 파일 헤더 검증
  const header = buffer.slice(0, 20);
  
  // PNG 파일 헤더 검증
  if (buffer.length >= 8) {
    const pngSignature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
    if (header.slice(0, 8).equals(pngSignature)) {
      // PNG 파일이지만 추가 검증
      if (buffer.includes(Buffer.from('tEXt', 'utf8')) || 
          buffer.includes(Buffer.from('zTXt', 'utf8'))) {
        // PNG 텍스트 청크에 스크립트가 있는지 확인
        const textChunks = extractPngTextChunks(buffer);
        for (const chunk of textChunks) {
          if (chunk.includes('<script') || chunk.includes('javascript:')) {
            return {
              safe: false,
              threat: 'PNG 메타데이터에서 스크립트 코드가 감지되었습니다'
            };
          }
        }
      }
    }
  }

  // JPEG 파일 헤더 검증
  if (buffer.length >= 2) {
    const jpegSignature = Buffer.from([0xFF, 0xD8]);
    if (header.slice(0, 2).equals(jpegSignature)) {
      // JPEG EXIF 데이터 검사
      if (buffer.includes(Buffer.from('Exif', 'utf8'))) {
        // EXIF 데이터에서 악성 코드 검사는 복잡하므로 기본적인 패턴만 확인
        const exifSection = buffer.slice(buffer.indexOf(Buffer.from('Exif', 'utf8')));
        if (exifSection.includes(Buffer.from('<script', 'utf8'))) {
          return {
            safe: false,
            threat: 'JPEG EXIF 데이터에서 스크립트 코드가 감지되었습니다'
          };
        }
      }
    }
  }

  return { safe: true };
}

/**
 * PNG 텍스트 청크 추출 (간단한 구현)
 */
function extractPngTextChunks(buffer: Buffer): string[] {
  const chunks: string[] = [];
  let offset = 8; // PNG 시그니처 이후

  while (offset < buffer.length - 8) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.slice(offset + 4, offset + 8).toString('ascii');
    
    if (type === 'tEXt' || type === 'zTXt') {
      const data = buffer.slice(offset + 8, offset + 8 + length);
      chunks.push(data.toString('utf8'));
    }
    
    offset += 8 + length + 4; // length + type + data + CRC
  }

  return chunks;
}

/**
 * 이미지 메타데이터 제거 및 재처리
 */
export async function sanitizeImage(
  buffer: Buffer,
  options: {
    maxWidth?: number;
    maxHeight?: number;
    quality?: number;
    format?: 'jpeg' | 'png' | 'webp';
  } = {}
): Promise<FileSecurityResult> {
  try {
    const originalSize = buffer.length;
    
    // Sharp를 사용하여 이미지 메타데이터 확인
    const metadata = await sharp(buffer).metadata();
    
    if (!metadata.width || !metadata.height) {
      return {
        success: false,
        error: '유효하지 않은 이미지 파일입니다'
      };
    }

    // 이미지 크기 제한 확인
    const maxDimensions = FILE_SECURITY_CONFIG.images.maxDimensions;
    if (metadata.width > maxDimensions.width || metadata.height > maxDimensions.height) {
      return {
        success: false,
        error: `이미지 크기가 너무 큽니다. 최대 ${maxDimensions.width}x${maxDimensions.height}px까지 지원됩니다`
      };
    }

    // 이미지 재처리 (메타데이터 제거 및 크기 조정)
    let sharpInstance = sharp(buffer)
      .rotate() // EXIF 회전 정보 적용 후 제거
      .withMetadata({}); // 모든 메타데이터 제거

    // 크기 조정
    if (options.maxWidth || options.maxHeight) {
      sharpInstance = sharpInstance.resize(options.maxWidth, options.maxHeight, {
        fit: 'inside',
        withoutEnlargement: true
      });
    }

    // 포맷 변환
    if (options.format) {
      switch (options.format) {
        case 'jpeg':
          sharpInstance = sharpInstance.jpeg({ 
            quality: options.quality || 85,
            progressive: true
          });
          break;
        case 'png':
          sharpInstance = sharpInstance.png({ 
            compressionLevel: 9,
            progressive: true
          });
          break;
        case 'webp':
          sharpInstance = sharpInstance.webp({ 
            quality: options.quality || 85
          });
          break;
      }
    }

    const sanitizedBuffer = await sharpInstance.toBuffer();
    const processedSize = sanitizedBuffer.length;

    return {
      success: true,
      sanitizedBuffer,
      metadata: {
        originalSize,
        processedSize,
        format: options.format || metadata.format || 'unknown',
        dimensions: {
          width: metadata.width,
          height: metadata.height
        }
      }
    };

  } catch (error) {
    console.error('Image sanitization error:', error);
    return {
      success: false,
      error: '이미지 처리 중 오류가 발생했습니다'
    };
  }
}

/**
 * 파일 해시 생성 (중복 검사용)
 */
export function generateFileHash(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * 종합적인 파일 보안 검증
 */
export async function validateFileUpload(
  file: File,
  type: 'image' | 'favicon' | 'ogImage' = 'image'
): Promise<FileSecurityResult> {
  try {
    // 설정 선택
    const config = type === 'favicon' 
      ? FILE_SECURITY_CONFIG.favicon
      : type === 'ogImage'
      ? FILE_SECURITY_CONFIG.ogImage
      : FILE_SECURITY_CONFIG.images;

    // 1. 파일 타입 검증
    const typeValidation = validateFileType(file, [...config.allowedMimeTypes]);
    if (!typeValidation.valid) {
      return { success: false, error: typeValidation.error };
    }

    // 2. 파일 크기 검증
    const sizeValidation = validateFileSize(file, config.maxSize);
    if (!sizeValidation.valid) {
      return { success: false, error: sizeValidation.error };
    }

    // 3. 파일 내용을 버퍼로 변환
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 4. 악성 코드 검사
    const malwareCheck = scanForMaliciousContent(buffer);
    if (!malwareCheck.safe) {
      return { success: false, error: malwareCheck.threat };
    }

    // 5. 이미지 재처리 및 메타데이터 제거
    const sanitizationOptions = type === 'favicon' 
      ? {
          maxWidth: (config as any).targetSize?.width,
          maxHeight: (config as any).targetSize?.height,
          format: (config as any).outputFormat as 'png'
        }
      : type === 'ogImage'
      ? {
          maxWidth: (config as any).targetSize?.width,
          maxHeight: (config as any).targetSize?.height,
          format: (config as any).outputFormat as 'jpeg',
          quality: 85
        }
      : {};

    const sanitizationResult = await sanitizeImage(buffer, sanitizationOptions);
    
    if (!sanitizationResult.success) {
      return sanitizationResult;
    }

    return {
      success: true,
      sanitizedBuffer: sanitizationResult.sanitizedBuffer,
      metadata: sanitizationResult.metadata
    };

  } catch (error) {
    console.error('File validation error:', error);
    return {
      success: false,
      error: '파일 검증 중 오류가 발생했습니다'
    };
  }
}

/**
 * 업로드된 파일의 바이러스 스캔 (외부 서비스 연동용)
 */
export async function scanFileForViruses(buffer: Buffer): Promise<{ clean: boolean; threat?: string }> {
  // 실제 구현에서는 ClamAV, VirusTotal API 등을 사용할 수 있습니다
  // 여기서는 기본적인 패턴 매칭만 구현
  
  try {
    // 실행 파일 시그니처 검사
    const executableSignatures = [
      Buffer.from([0x4D, 0x5A]), // PE 실행 파일 (MZ)
      Buffer.from([0x7F, 0x45, 0x4C, 0x46]), // ELF 실행 파일
      Buffer.from([0xCA, 0xFE, 0xBA, 0xBE]), // Mach-O 실행 파일
    ];

    for (const signature of executableSignatures) {
      if (buffer.slice(0, signature.length).equals(signature)) {
        return {
          clean: false,
          threat: '실행 파일이 감지되었습니다'
        };
      }
    }

    // 압축 파일 내부의 실행 파일 검사 (ZIP, RAR 등)
    const zipSignature = Buffer.from([0x50, 0x4B, 0x03, 0x04]);
    if (buffer.slice(0, 4).equals(zipSignature)) {
      return {
        clean: false,
        threat: '압축 파일은 보안상 허용되지 않습니다'
      };
    }

    return { clean: true };

  } catch (error) {
    console.error('Virus scan error:', error);
    return {
      clean: false,
      threat: '바이러스 스캔 중 오류가 발생했습니다'
    };
  }
}

/**
 * 파일 업로드 로깅
 */
export function logFileUpload(
  userId: string,
  filename: string,
  fileSize: number,
  fileHash: string,
  uploadResult: 'success' | 'blocked' | 'error',
  reason?: string
): void {
  const logEntry = {
    timestamp: new Date().toISOString(),
    userId,
    filename,
    fileSize,
    fileHash,
    result: uploadResult,
    reason,
    userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : 'server'
  };

  // 실제 구현에서는 데이터베이스나 로그 파일에 저장
  console.log('File upload log:', logEntry);
  
  // 보안 이벤트 알림 (의심스러운 활동 감지 시)
  if (uploadResult === 'blocked') {
    console.warn('Security alert: Blocked file upload', logEntry);
    // 여기서 보안 팀에 알림을 보낼 수 있습니다
  }
}