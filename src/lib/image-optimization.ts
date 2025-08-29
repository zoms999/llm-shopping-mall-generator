import sharp from 'sharp';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

// Image optimization configurations
export const IMAGE_CONFIGS = {
  FAVICON: {
    sizes: [16, 32, 48, 64, 128, 256],
    format: 'png' as const,
    quality: 90,
    maxFileSize: 1024 * 1024, // 1MB
  },
  OG_IMAGE: {
    width: 1200,
    height: 630,
    format: 'jpeg' as const,
    quality: 85,
    maxFileSize: 2 * 1024 * 1024, // 2MB
  },
  PRODUCT_IMAGE: {
    sizes: {
      thumbnail: { width: 150, height: 150 },
      small: { width: 300, height: 300 },
      medium: { width: 600, height: 600 },
      large: { width: 1200, height: 1200 },
    },
    format: 'webp' as const,
    quality: 80,
    maxFileSize: 5 * 1024 * 1024, // 5MB
  },
  BANNER_IMAGE: {
    sizes: {
      mobile: { width: 768, height: 400 },
      tablet: { width: 1024, height: 500 },
      desktop: { width: 1920, height: 600 },
    },
    format: 'webp' as const,
    quality: 85,
    maxFileSize: 3 * 1024 * 1024, // 3MB
  }
} as const;

// Supported image formats
const SUPPORTED_FORMATS = ['jpeg', 'jpg', 'png', 'webp', 'gif', 'svg'] as const;
type SupportedFormat = typeof SUPPORTED_FORMATS[number];

// Image validation
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  // Check file size
  if (file.size > 10 * 1024 * 1024) { // 10MB max
    return { valid: false, error: 'File size too large (max 10MB)' };
  }

  // Check file type
  const extension = file.name.split('.').pop()?.toLowerCase() as SupportedFormat;
  if (!extension || !SUPPORTED_FORMATS.includes(extension)) {
    return { valid: false, error: 'Unsupported file format' };
  }

  // Check MIME type
  const validMimeTypes = [
    'image/jpeg',
    'image/jpg', 
    'image/png',
    'image/webp',
    'image/gif',
    'image/svg+xml'
  ];
  
  if (!validMimeTypes.includes(file.type)) {
    return { valid: false, error: 'Invalid MIME type' };
  }

  return { valid: true };
}

// Optimize favicon with multiple sizes
export async function optimizeFavicon(
  buffer: Buffer,
  outputDir: string,
  filename: string
): Promise<{ paths: string[]; sizes: number[] }> {
  const { sizes, format, quality } = IMAGE_CONFIGS.FAVICON;
  const paths: string[] = [];

  // Ensure output directory exists
  if (!existsSync(outputDir)) {
    await mkdir(outputDir, { recursive: true });
  }

  // Generate multiple sizes
  for (const size of sizes) {
    const outputPath = join(outputDir, `${filename}-${size}x${size}.${format}`);
    
    await sharp(buffer)
      .resize(size, size, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 0 }
      })
      .png({ quality, compressionLevel: 9 })
      .toFile(outputPath);
    
    paths.push(outputPath);
  }

  return { paths, sizes: [...sizes] };
}

// Optimize OG image
export async function optimizeOGImage(
  buffer: Buffer,
  outputDir: string,
  filename: string
): Promise<{ path: string; width: number; height: number }> {
  const { width, height, format, quality } = IMAGE_CONFIGS.OG_IMAGE;

  // Ensure output directory exists
  if (!existsSync(outputDir)) {
    await mkdir(outputDir, { recursive: true });
  }

  const outputPath = join(outputDir, `${filename}.${format}`);

  await sharp(buffer)
    .resize(width, height, {
      fit: 'cover',
      position: 'center'
    })
    .jpeg({ quality, progressive: true })
    .toFile(outputPath);

  return { path: outputPath, width, height };
}

// Optimize product image with multiple sizes
export async function optimizeProductImage(
  buffer: Buffer,
  outputDir: string,
  filename: string
): Promise<{ paths: Record<string, string>; metadata: any }> {
  const { sizes, format, quality } = IMAGE_CONFIGS.PRODUCT_IMAGE;
  const paths: Record<string, string> = {};

  // Ensure output directory exists
  if (!existsSync(outputDir)) {
    await mkdir(outputDir, { recursive: true });
  }

  // Get original image metadata
  const metadata = await sharp(buffer).metadata();

  // Generate different sizes
  for (const [sizeName, dimensions] of Object.entries(sizes)) {
    const outputPath = join(outputDir, `${filename}-${sizeName}.${format}`);
    
    await sharp(buffer)
      .resize(dimensions.width, dimensions.height, {
        fit: 'cover',
        position: 'center'
      })
      .webp({ quality, effort: 6 })
      .toFile(outputPath);
    
    paths[sizeName] = outputPath;
  }

  return { paths, metadata };
}

// Optimize banner image with responsive sizes
export async function optimizeBannerImage(
  buffer: Buffer,
  outputDir: string,
  filename: string
): Promise<{ paths: Record<string, string>; metadata: any }> {
  const { sizes, format, quality } = IMAGE_CONFIGS.BANNER_IMAGE;
  const paths: Record<string, string> = {};

  // Ensure output directory exists
  if (!existsSync(outputDir)) {
    await mkdir(outputDir, { recursive: true });
  }

  // Get original image metadata
  const metadata = await sharp(buffer).metadata();

  // Generate responsive sizes
  for (const [sizeName, dimensions] of Object.entries(sizes)) {
    const outputPath = join(outputDir, `${filename}-${sizeName}.${format}`);
    
    await sharp(buffer)
      .resize(dimensions.width, dimensions.height, {
        fit: 'cover',
        position: 'center'
      })
      .webp({ quality, effort: 6 })
      .toFile(outputPath);
    
    paths[sizeName] = outputPath;
  }

  return { paths, metadata };
}

// Generic image optimization
export async function optimizeImage(
  buffer: Buffer,
  options: {
    width?: number;
    height?: number;
    format?: 'jpeg' | 'png' | 'webp';
    quality?: number;
    fit?: 'cover' | 'contain' | 'fill' | 'inside' | 'outside';
  } = {}
): Promise<Buffer> {
  const {
    width,
    height,
    format = 'webp',
    quality = 80,
    fit = 'cover'
  } = options;

  let pipeline = sharp(buffer);

  // Resize if dimensions provided
  if (width || height) {
    pipeline = pipeline.resize(width, height, { fit });
  }

  // Apply format and quality
  switch (format) {
    case 'jpeg':
      pipeline = pipeline.jpeg({ quality, progressive: true });
      break;
    case 'png':
      pipeline = pipeline.png({ quality, compressionLevel: 9 });
      break;
    case 'webp':
      pipeline = pipeline.webp({ quality, effort: 6 });
      break;
  }

  return pipeline.toBuffer();
}

// Batch image optimization
export async function batchOptimizeImages(
  images: Array<{ buffer: Buffer; filename: string; type: keyof typeof IMAGE_CONFIGS }>,
  outputDir: string
): Promise<Array<{ filename: string; paths: string[] | Record<string, string>; error?: string }>> {
  const results = [];

  for (const { buffer, filename, type } of images) {
    try {
      let result;
      
      switch (type) {
        case 'FAVICON':
          result = await optimizeFavicon(buffer, outputDir, filename);
          results.push({ filename, paths: result.paths });
          break;
        case 'OG_IMAGE':
          result = await optimizeOGImage(buffer, outputDir, filename);
          results.push({ filename, paths: [result.path] });
          break;
        case 'PRODUCT_IMAGE':
          result = await optimizeProductImage(buffer, outputDir, filename);
          results.push({ filename, paths: result.paths });
          break;
        case 'BANNER_IMAGE':
          result = await optimizeBannerImage(buffer, outputDir, filename);
          results.push({ filename, paths: result.paths });
          break;
        default:
          results.push({ filename, paths: [], error: 'Unknown image type' });
      }
    } catch (error) {
      results.push({ 
        filename, 
        paths: [], 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  }

  return results;
}

// Image compression utility
export async function compressImage(
  buffer: Buffer,
  targetSizeKB: number,
  maxIterations: number = 5
): Promise<{ buffer: Buffer; quality: number; sizeKB: number }> {
  let quality = 90;
  let compressed = buffer;
  let iterations = 0;

  while (iterations < maxIterations) {
    compressed = await sharp(buffer)
      .jpeg({ quality, progressive: true })
      .toBuffer();

    const sizeKB = compressed.length / 1024;
    
    if (sizeKB <= targetSizeKB || quality <= 10) {
      return { buffer: compressed, quality, sizeKB };
    }

    quality -= 10;
    iterations++;
  }

  return { buffer: compressed, quality, sizeKB: compressed.length / 1024 };
}

// Generate responsive image srcset
export function generateSrcSet(
  basePath: string,
  sizes: Record<string, { width: number; height: number }>
): string {
  return Object.entries(sizes)
    .map(([sizeName, dimensions]) => `${basePath}-${sizeName}.webp ${dimensions.width}w`)
    .join(', ');
}

// Image metadata extraction
export async function extractImageMetadata(buffer: Buffer): Promise<{
  width: number;
  height: number;
  format: string;
  size: number;
  hasAlpha: boolean;
  colorSpace: string;
}> {
  const metadata = await sharp(buffer).metadata();
  
  return {
    width: metadata.width || 0,
    height: metadata.height || 0,
    format: metadata.format || 'unknown',
    size: buffer.length,
    hasAlpha: metadata.hasAlpha || false,
    colorSpace: metadata.space || 'unknown'
  };
}