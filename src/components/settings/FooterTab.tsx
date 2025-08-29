'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
// Removed lucide-react dependency - using inline SVGs instead

interface FooterSettings {
  style: 'minimal' | 'standard' | 'comprehensive';
  showBusinessInfo: boolean;
  showLegalNotices: boolean;
  customLinks: Array<{
    title: string;
    url: string;
  }>;
  socialLinks: Array<{
    platform: string;
    url: string;
  }>;
  customLegalText?: string;
  autoUpdate: boolean;
}

interface FooterTabProps {
  siteId: string;
  siteName: string;
  businessInfo?: any;
  currentSettings?: FooterSettings;
  onSettingsUpdate?: (settings: FooterSettings) => void;
}

export function FooterTab({ 
  siteId, 
  siteName, 
  businessInfo,
  currentSettings = {
    style: 'standard',
    showBusinessInfo: true,
    showLegalNotices: true,
    customLinks: [],
    socialLinks: [],
    autoUpdate: true,
  },
  onSettingsUpdate 
}: FooterTabProps) {
  const [settings, setSettings] = useState<FooterSettings>(currentSettings);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<any>(null);
  const [footerStatus, setFooterStatus] = useState<any>(null);

  const socialPlatforms = [
    { value: 'facebook', label: 'Facebook' },
    { value: 'instagram', label: 'Instagram' },
    { value: 'twitter', label: 'Twitter' },
    { value: 'youtube', label: 'YouTube' },
    { value: 'blog', label: '블로그' },
    { value: 'kakao', label: '카카오톡' },
  ];

  const handleSettingsChange = (field: keyof FooterSettings, value: any) => {
    setSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleCustomLinkAdd = () => {
    setSettings(prev => ({
      ...prev,
      customLinks: [...prev.customLinks, { title: '', url: '' }],
    }));
  };

  const handleCustomLinkUpdate = (index: number, field: 'title' | 'url', value: string) => {
    setSettings(prev => ({
      ...prev,
      customLinks: prev.customLinks.map((link, i) => 
        i === index ? { ...link, [field]: value } : link
      ),
    }));
  };

  const handleCustomLinkRemove = (index: number) => {
    setSettings(prev => ({
      ...prev,
      customLinks: prev.customLinks.filter((_, i) => i !== index),
    }));
  };

  const handleSocialLinkAdd = () => {
    setSettings(prev => ({
      ...prev,
      socialLinks: [...prev.socialLinks, { platform: 'facebook', url: '' }],
    }));
  };

  const handleSocialLinkUpdate = (index: number, field: 'platform' | 'url', value: string) => {
    setSettings(prev => ({
      ...prev,
      socialLinks: prev.socialLinks.map((link, i) => 
        i === index ? { ...link, [field]: value } : link
      ),
    }));
  };

  const handleSocialLinkRemove = (index: number) => {
    setSettings(prev => ({
      ...prev,
      socialLinks: prev.socialLinks.filter((_, i) => i !== index),
    }));
  };

  const handlePreview = async () => {
    try {
      const response = await fetch(`/api/sites/${siteId}/footer/auto-update?style=${settings.style}`);
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setPreviewTemplate(data.template);
        }
      }
    } catch (error) {
      console.error('푸터 미리보기 오류:', error);
    }
  };

  const loadFooterStatus = async () => {
    try {
      const response = await fetch(`/api/sites/${siteId}/footer/status`);
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setFooterStatus(data.status);
        }
      }
    } catch (error) {
      console.error('푸터 상태 조회 오류:', error);
    }
  };

  const handleSave = async () => {
    setIsLoading(true);
    setMessage(null);

    try {
      // 푸터 설정 저장
      const response = await fetch(`/api/sites/${siteId}/footer/settings`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(settings),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setMessage({ type: 'success', text: '푸터 설정이 저장되었습니다' });
        onSettingsUpdate?.(settings);

        // 자동 업데이트가 활성화된 경우 푸터 업데이트
        if (settings.autoUpdate && businessInfo) {
          await handleAutoUpdate();
        }
      } else {
        setMessage({ type: 'error', text: data.error || '푸터 설정 저장에 실패했습니다' });
      }
    } catch (error) {
      console.error('푸터 설정 저장 오류:', error);
      setMessage({ type: 'error', text: '푸터 설정 저장 중 오류가 발생했습니다' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAutoUpdate = async () => {
    try {
      const response = await fetch(`/api/sites/${siteId}/footer/auto-update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          businessInfo,
          preserveCustomLinks: true,
          updateLegalNotice: settings.showLegalNotices,
          footerStyle: settings.style,
          forceUpdate: true,
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setMessage({ 
          type: 'success', 
          text: `푸터가 자동으로 업데이트되었습니다 (${data.updatedSections || 0}개 섹션)` 
        });
        await loadFooterStatus(); // 상태 새로고침
      } else {
        setMessage({ 
          type: 'error', 
          text: data.message || '푸터 업데이트에 실패했습니다' 
        });
      }
    } catch (error) {
      console.error('푸터 자동 업데이트 오류:', error);
      setMessage({ type: 'error', text: '푸터 업데이트 중 오류가 발생했습니다' });
    }
  };

  useEffect(() => {
    handlePreview();
    loadFooterStatus();
  }, [settings.style]);

  useEffect(() => {
    loadFooterStatus();
  }, [siteId]);

  return (
    <div className="space-y-6">
      {/* 푸터 상태 */}
      {footerStatus && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
              </svg>
              푸터 상태
              {footerStatus.isAutoUpdateEnabled && (
                <Badge variant="secondary">자동 업데이트 활성화</Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">
                  {footerStatus.footerSectionsCount}
                </div>
                <div className="text-xs text-gray-500">푸터 섹션</div>
              </div>
              <div className="text-center">
                <div className={`text-2xl font-bold ${
                  footerStatus.businessInfoComplete ? 'text-green-600' : 'text-red-600'
                }`}>
                  {footerStatus.businessInfoComplete ? '완료' : '미완료'}
                </div>
                <div className="text-xs text-gray-500">사업자 정보</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">
                  {footerStatus.lastUpdated 
                    ? new Date(footerStatus.lastUpdated).toLocaleDateString()
                    : '없음'
                  }
                </div>
                <div className="text-xs text-gray-500">마지막 업데이트</div>
              </div>
              <div className="text-center">
                <div className={`text-2xl font-bold ${
                  footerStatus.isAutoUpdateEnabled ? 'text-green-600' : 'text-gray-400'
                }`}>
                  {footerStatus.isAutoUpdateEnabled ? 'ON' : 'OFF'}
                </div>
                <div className="text-xs text-gray-500">자동 업데이트</div>
              </div>
            </div>

            {/* 추천사항 */}
            {footerStatus.recommendations && footerStatus.recommendations.length > 0 && (
              <div>
                <h4 className="font-medium text-orange-700 mb-2 flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  추천사항
                </h4>
                <ul className="space-y-1">
                  {footerStatus.recommendations.map((recommendation: string, index: number) => (
                    <li key={index} className="text-sm text-orange-600 flex items-center gap-2">
                      <div className="w-1 h-1 bg-orange-500 rounded-full" />
                      {recommendation}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 푸터 스타일 설정 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
            </svg>
            푸터 스타일
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="footerStyle">푸터 스타일</Label>
            <Select 
              value={settings.style} 
              onValueChange={(value) => handleSettingsChange('style', value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="푸터 스타일을 선택하세요" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="minimal">
                  <div>
                    <div className="font-medium">미니멀</div>
                    <div className="text-xs text-gray-500">기본 정보만 표시</div>
                  </div>
                </SelectItem>
                <SelectItem value="standard">
                  <div>
                    <div className="font-medium">표준</div>
                    <div className="text-xs text-gray-500">일반적인 푸터 구성</div>
                  </div>
                </SelectItem>
                <SelectItem value="comprehensive">
                  <div>
                    <div className="font-medium">종합</div>
                    <div className="text-xs text-gray-500">모든 정보 포함</div>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="showBusinessInfo"
              checked={settings.showBusinessInfo}
              onCheckedChange={(checked) => handleSettingsChange('showBusinessInfo', !!checked)}
            />
            <Label htmlFor="showBusinessInfo">사업자 정보 표시</Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="showLegalNotices"
              checked={settings.showLegalNotices}
              onCheckedChange={(checked) => handleSettingsChange('showLegalNotices', !!checked)}
            />
            <Label htmlFor="showLegalNotices">법적 고지사항 표시</Label>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="autoUpdate"
              checked={settings.autoUpdate}
              onCheckedChange={(checked) => handleSettingsChange('autoUpdate', !!checked)}
            />
            <Label htmlFor="autoUpdate">사업자 정보 변경 시 자동 업데이트</Label>
          </div>
        </CardContent>
      </Card>

      {/* 커스텀 링크 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>커스텀 링크</span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleCustomLinkAdd}
              className="flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              링크 추가
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {settings.customLinks.map((link, index) => (
            <div key={index} className="flex gap-2">
              <Input
                placeholder="링크 제목"
                value={link.title}
                onChange={(e) => handleCustomLinkUpdate(index, 'title', e.target.value)}
              />
              <Input
                placeholder="URL"
                value={link.url}
                onChange={(e) => handleCustomLinkUpdate(index, 'url', e.target.value)}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleCustomLinkRemove(index)}
                className="text-red-600 hover:text-red-700"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </Button>
            </div>
          ))}
          {settings.customLinks.length === 0 && (
            <p className="text-gray-500 text-sm">커스텀 링크가 없습니다</p>
          )}
        </CardContent>
      </Card>

      {/* 소셜 미디어 링크 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>소셜 미디어 링크</span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSocialLinkAdd}
              className="flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              소셜 링크 추가
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {settings.socialLinks.map((link, index) => (
            <div key={index} className="flex gap-2">
              <Select
                value={link.platform}
                onValueChange={(value) => handleSocialLinkUpdate(index, 'platform', value)}
              >
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {socialPlatforms.map(platform => (
                    <SelectItem key={platform.value} value={platform.value}>
                      {platform.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                placeholder="URL"
                value={link.url}
                onChange={(e) => handleSocialLinkUpdate(index, 'url', e.target.value)}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleSocialLinkRemove(index)}
                className="text-red-600 hover:text-red-700"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </Button>
            </div>
          ))}
          {settings.socialLinks.length === 0 && (
            <p className="text-gray-500 text-sm">소셜 미디어 링크가 없습니다</p>
          )}
        </CardContent>
      </Card>

      {/* 커스텀 법적 고지사항 */}
      {settings.showLegalNotices && (
        <Card>
          <CardHeader>
            <CardTitle>법적 고지사항</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="customLegalText">커스텀 법적 고지사항</Label>
              <Textarea
                id="customLegalText"
                value={settings.customLegalText || ''}
                onChange={(e) => handleSettingsChange('customLegalText', e.target.value)}
                placeholder="기본 법적 고지사항 대신 사용할 텍스트를 입력하세요 (비워두면 자동 생성)"
                rows={6}
              />
              <div className="text-xs text-gray-500 mt-1">
                비워두면 사업자 정보를 기반으로 자동 생성됩니다
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 푸터 미리보기 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              푸터 미리보기
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={handlePreview}
              className="flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              미리보기 새로고침
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {previewTemplate ? (
            <div className="bg-gray-900 text-white p-6 rounded-lg">
              <div className="grid md:grid-cols-3 gap-6 text-sm">
                {/* 회사 정보 */}
                <div>
                  <h4 className="font-bold text-lg mb-2">{previewTemplate.companyName}</h4>
                  {previewTemplate.description && (
                    <p className="text-gray-300 mb-2">{previewTemplate.description}</p>
                  )}
                  
                  {previewTemplate.showBusinessInfo && previewTemplate.businessInfo && (
                    <div className="text-gray-400 text-xs space-y-1">
                      {previewTemplate.businessInfo.ceoName && (
                        <p>대표자: {previewTemplate.businessInfo.ceoName}</p>
                      )}
                      {previewTemplate.businessInfo.businessNumber && (
                        <p>사업자등록번호: {previewTemplate.businessInfo.businessNumber}</p>
                      )}
                      {previewTemplate.businessInfo.ecommerceNumber && (
                        <p>통신판매업신고번호: {previewTemplate.businessInfo.ecommerceNumber}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* 링크 */}
                <div className="md:col-span-2">
                  {previewTemplate.links && previewTemplate.links.length > 0 && (
                    <div>
                      <h4 className="font-semibold mb-2">링크</h4>
                      <div className="grid grid-cols-2 gap-2">
                        {previewTemplate.links.slice(0, 6).map((link: any, index: number) => (
                          <div key={index} className="text-gray-300 text-xs">
                            {link.title}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 저작권 */}
              <div className="border-t border-gray-700 mt-4 pt-4 text-center">
                <p className="text-gray-400 text-xs">
                  © {new Date().getFullYear()} {previewTemplate.companyName}. All rights reserved.
                </p>
              </div>

              {/* 법적 고지사항 */}
              {previewTemplate.showLegalNotices && (
                <div className="mt-4 text-xs text-gray-500 leading-relaxed">
                  {previewTemplate.customLegalText || '법적 고지사항이 여기에 표시됩니다...'}
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              미리보기를 불러오는 중...
            </div>
          )}
        </CardContent>
      </Card>

      {/* 자동 업데이트 안내 */}
      {businessInfo && (
        <Card>
          <CardContent className="p-4">
            <div className="bg-blue-50 p-4 rounded-lg">
              <h4 className="font-medium text-blue-900 mb-2">자동 업데이트 기능</h4>
              <div className="text-sm text-blue-800 space-y-1">
                <p>• 사업자 정보가 변경되면 푸터가 자동으로 업데이트됩니다</p>
                <p>• 법적 고지사항이 사업자 정보에 맞게 자동 생성됩니다</p>
                <p>• 기존 커스텀 링크와 스타일은 보존됩니다</p>
              </div>
              {settings.autoUpdate && (
                <Badge variant="secondary" className="mt-2">
                  자동 업데이트 활성화됨
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 저장 버튼 */}
      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={handleAutoUpdate}
          disabled={isLoading || !businessInfo}
          className="flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          지금 업데이트
        </Button>
        <Button
          onClick={handleSave}
          disabled={isLoading}
          className="flex items-center gap-2"
        >
          {isLoading ? (
            <>
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              저장 중...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              설정 저장
            </>
          )}
        </Button>
      </div>

      {/* 메시지 표시 */}
      {message && (
        <Card>
          <CardContent className="p-4">
            <div className={`flex items-center gap-2 ${
              message.type === 'success' ? 'text-green-600' : 'text-red-600'
            }`}>
              {message.type === 'success' ? (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
              <span className="text-sm">{message.text}</span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}