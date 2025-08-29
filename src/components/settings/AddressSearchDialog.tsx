'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, MapPin } from 'lucide-react';
import { useToast } from '@/hooks/useToast';

interface AddressSearchResult {
  address: string;
  postalCode: string;
  roadAddress?: string;
  jibunAddress?: string;
}

interface AddressSearchDialogProps {
  onSelect: (address: { address: string; postalCode: string }) => void;
  onClose: () => void;
}

export function AddressSearchDialog({ onSelect, onClose }: AddressSearchDialogProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AddressSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const { showError, showInfo } = useToast();

  // 주소 검색
  const handleSearch = async () => {
    if (!query.trim() || query.trim().length < 2) {
      showError('검색어는 2자 이상 입력해주세요');
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`/api/address/search?q=${encodeURIComponent(query.trim())}`);
      
      if (!response.ok) {
        throw new Error('주소 검색에 실패했습니다');
      }

      const data = await response.json();
      setResults(data.results || []);
      setSearched(true);

      if (data.results.length === 0) {
        showInfo('검색 결과가 없습니다. 다른 키워드로 검색해보세요');
      }
    } catch (error) {
      console.error('주소 검색 오류:', error);
      showError('주소 검색 중 오류가 발생했습니다');
      setResults([]);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  };

  // 엔터키 처리
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  // 주소 선택
  const handleSelect = (result: AddressSearchResult) => {
    onSelect({
      address: result.roadAddress || result.address,
      postalCode: result.postalCode,
    });
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>주소 검색</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
          {/* 검색 입력 */}
          <div className="flex gap-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="도로명, 건물명, 지번 등을 입력하세요"
              className="flex-1"
            />
            <Button onClick={handleSearch} disabled={loading} className="flex items-center gap-2">
              <Search className="w-4 h-4" />
              {loading ? '검색 중...' : '검색'}
            </Button>
          </div>

          {/* 검색 결과 */}
          <div className="flex-1 overflow-y-auto">
            {!searched && (
              <div className="text-center text-gray-500 py-8">
                주소를 검색해주세요
              </div>
            )}

            {searched && results.length === 0 && (
              <div className="text-center text-gray-500 py-8">
                <MapPin className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>검색 결과가 없습니다</p>
                <p className="text-sm">다른 키워드로 검색해보세요</p>
              </div>
            )}

            {results.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm text-gray-600 mb-3">
                  {results.length}개의 주소를 찾았습니다
                </p>
                {results.map((result, index) => (
                  <div
                    key={index}
                    className="p-3 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => handleSelect(result)}
                  >
                    <div className="flex items-start gap-3">
                      <MapPin className="w-4 h-4 mt-1 text-gray-400" />
                      <div className="flex-1">
                        <div className="font-medium text-sm">
                          {result.roadAddress || result.address}
                        </div>
                        {result.jibunAddress && result.jibunAddress !== result.address && (
                          <div className="text-xs text-gray-500 mt-1">
                            지번: {result.jibunAddress}
                          </div>
                        )}
                        <div className="text-xs text-blue-600 mt-1">
                          우편번호: {result.postalCode}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 안내 메시지 */}
          <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded">
            <p>• 도로명 주소를 우선적으로 검색합니다</p>
            <p>• 정확한 주소를 입력하면 더 정확한 결과를 얻을 수 있습니다</p>
            <p>• 주소 검색 API가 설정되지 않은 경우 수동으로 입력해주세요</p>
          </div>

          {/* 버튼 */}
          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" onClick={onClose}>
              취소
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}