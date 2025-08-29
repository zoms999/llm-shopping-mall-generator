import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as searchAddress } from '@/app/api/address/search/route';

describe('Address Search API', () => {
  describe('GET /api/address/search', () => {
    it('should return search results for valid query', async () => {
      const request = new NextRequest('http://localhost/api/address/search?q=테헤란로');
      const response = await searchAddress(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(Array.isArray(data.results)).toBe(true);
      expect(data.results.length).toBeGreaterThan(0);
      
      // 결과 구조 검증
      const firstResult = data.results[0];
      expect(firstResult).toHaveProperty('address');
      expect(firstResult).toHaveProperty('postalCode');
      expect(firstResult).toHaveProperty('roadAddress');
      expect(firstResult).toHaveProperty('jibunAddress');
    });

    it('should return 400 for empty query', async () => {
      const request = new NextRequest('http://localhost/api/address/search?q=');
      const response = await searchAddress(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('검색어는 2자 이상 입력해주세요');
    });

    it('should return 400 for short query', async () => {
      const request = new NextRequest('http://localhost/api/address/search?q=a');
      const response = await searchAddress(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('검색어는 2자 이상 입력해주세요');
    });

    it('should return empty results for non-matching query', async () => {
      const request = new NextRequest('http://localhost/api/address/search?q=존재하지않는주소');
      const response = await searchAddress(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.results).toHaveLength(0);
    });

    it('should handle missing query parameter', async () => {
      const request = new NextRequest('http://localhost/api/address/search');
      const response = await searchAddress(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.error).toBe('검색어는 2자 이상 입력해주세요');
    });

    it('should filter results based on query', async () => {
      const request = new NextRequest('http://localhost/api/address/search?q=152');
      const response = await searchAddress(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      
      // 모든 결과가 검색어를 포함하는지 확인
      data.results.forEach((result: any) => {
        const containsQuery = 
          result.address.includes('152') ||
          result.roadAddress?.includes('152') ||
          result.jibunAddress?.includes('152');
        expect(containsQuery).toBe(true);
      });
    });
  });
});