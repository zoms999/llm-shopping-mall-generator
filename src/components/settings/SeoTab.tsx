'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ExternalLink } from 'lucide-react';
import { ImageUpload } from './ImageUpload';

interface SeoSettings {
  metaTitle?: string;
  metaDescription?: string;
  metaKeywords?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImageUrl?: string;
  twitterTitle?: string;
  twitterDescription?: string;
  twitterImageUrl?: string;
  canonicalUrl?: string;
  robotsTxt?: string;
  customMetaTags?: string;
}

interface SeoTabProps {
  siteId: string;
  siteName: string;
  siteDescription: string;
  currentSettings?: SeoSettings;
  onSettingsUpdate?: (settings: SeoSettings) => void;
}

export function SeoTab({ 
  siteId, 
  siteName, 
  siteDescription, 
  currentSettings = {},
  onSettingsUpdate 
}: SeoTabProps) {
  const [settings, setSettings] = useState<SeoSettings>({
    metaTitle: siteName,
    metaDescription: siteDescription,
    metaKeywords: '',
    ogTitle: siteName,
    ogDescription: siteDescription,
    ogImageUrl: '',
    twitterTitle: siteName,
    twitterDescription: siteDescription,
    twitterImageUrl: '',
    canonicalUrl: '',
    robotsTxt: 'index, follow',
    customMetaTags: '',
    ...currentSettings,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [previewMode, setPreviewMode] = useState<'google' | 'facebook' | 'twitter'>('google');
  const [seoAnalysis, setSeoAnalysis] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const handleInputChange = (field: keyof SeoSettings, value: string) => {
    setSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    setIsLoading(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/sites/${siteId}/seo`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(settings),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setMessage({ type: 'success', text: 'SEO 설정이 저장되었습니다' });
        onSettingsUpdate?.(settings);
      } else {
        setMessage({ type: 'error', text: data.error || 'SEO 설정 저장에 실패했습니다' });
      }
    } catch (error) {
      console.error('SEO 설정 저장 오류:', error);
      setMessage({ type: 'error', text: 'SEO 설정 저장 중 오류가 발생했습니다' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageUpload = (field: 'ogImageUrl' | 'twitterImageUrl') => (imageUrl: string) => {
    setSettings(prev => ({ ...prev, [field]: imageUrl }));
  };

  const generateKeywords = async () => {
    try {
      const response = await fetch(`/api/sites/${siteId}/seo/keywords`, {
        method: 'POST',
      });
      
      if (response.ok) {
        const data = await response.json();
        setSettings(prev => ({ ...prev, metaKeywords: data.keywords.join(', ') }));
        setMessage({ type: 'success', text: '키워드가 자동 생성되었습니다' });
      } else {
        // 기본 키워드 생성
        const keywords = [
          siteName,
          '온라인쇼핑',
          '쇼핑몰',
          '온라인스토어',
          'ecommerce',
        ].join(', ');
        
        setSettings(prev => ({ ...prev, metaKeywords: keywords }));
      }
    } catch (error) {
      console.error('키워드 생성 오류:', error);
      // 기본 키워드 생성
      const keywords = [
        siteName,
        '온라인쇼핑',
        '쇼핑몰',
        '온라인스토어',
        'ecommerce',
      ].join(', ');
      
      setSettings(prev => ({ ...prev, metaKeywords: keywords }));
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setMessage({ type: 'success', text: '클립보드에 복사되었습니다' });
  };

  const analyzeSeo = async () => {
    setIsAnalyzing(true);
    try {
      const response = await fetch(`/api/sites/${siteId}/seo`, {
        method: 'POST',
      });

      if (response.ok) {
        const data = await response.json();
        setSeoAnalysis(data.analysis);
      } else {
        setMessage({ type: 'error', text: 'SEO 분석에 실패했습니다' });
      }
    } catch (error) {
      console.error('SEO 분석 오류:', error);
      setMessage({ type: 'error', text: 'SEO 분석 중 오류가 발생했습니다' });
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 컴포넌트 마운트 시 SEO 분석 실행
  useEffect(() => {
    analyzeSeo();
  }, [siteId]);

  const getPreviewData = () => {
    switch (previewMode) {
      case 'google':
        return {
          title: settings.metaTitle || siteName,
          description: settings.metaDescription || siteDescription,
          url: settings.canonicalUrl || `https://example.com/site/${siteId}`,
        };
      case 'facebook':
        return {
          title: settings.ogTitle || settings.metaTitle || siteName,
          description: settings.ogDescription || settings.metaDescription || siteDescription,
          image: settings.ogImageUrl,
        };
      case 'twitter':
        return {
          title: settings.twitterTitle || settings.metaTitle || siteName,
          description: settings.twitterDescription || settings.metaDescription || siteDescription,
          image: settings.twitterImageUrl || settings.ogImageUrl,
        };
      default:
        return {};
    }
  };

  const previewData = getPreviewData();

  return (
    <div className="space-y-6">
      {/* SEO 분석 결과 */}
      {seoAnalysis && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              SEO 분석 결과
              <Badge variant={
                seoAnalysis.grade === 'A+' || seoAnalysis.grade === 'A' ? 'default' :
                seoAnalysis.grade === 'B' || seoAnalysis.grade === 'C' ? 'secondary' : 'destructive'
              }>
                {seoAnalysis.score}/100 ({seoAnalysis.grade})
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* 점수 바 */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>전체 점수</span>
                <span>{seoAnalysis.score}/100</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className={`h-2 rounded-full ${
                    seoAnalysis.score >= 80 ? 'bg-green-500' :
                    seoAnalysis.score >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${seoAnalysis.score}%` }}
                />
              </div>
            </div>

            {/* 카테고리별 점수 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">
                  {seoAnalysis.categories.basic.score}/{seoAnalysis.categories.basic.maxScore}
                </div>
                <div className="text-xs text-gray-500">기본 SEO</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {seoAnalysis.categories.content.score}/{seoAnalysis.categories.content.maxScore}
                </div>
                <div className="text-xs text-gray-500">콘텐츠</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">
                  {seoAnalysis.categories.technical.score}/{seoAnalysis.categories.technical.maxScore}
                </div>
                <div className="text-xs text-gray-500">기술적</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-pink-600">
                  {seoAnalysis.categories.social.score}/{seoAnalysis.categories.social.maxScore}
                </div>
                <div className="text-xs text-gray-500">소셜</div>
              </div>
            </div>

            {/* 강점 */}
            {seoAnalysis.strengths.length > 0 && (
              <div>
                <h4 className="font-medium text-green-700 mb-2 flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  강점
                </h4>
                <ul className="space-y-1">
                  {seoAnalysis.strengths.map((strength: string, index: number) => (
                    <li key={index} className="text-sm text-green-600 flex items-center gap-2">
                      <div className="w-1 h-1 bg-green-500 rounded-full" />
                      {strength}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 문제점 */}
            {seoAnalysis.issues.length > 0 && (
              <div>
                <h4 className="font-medium text-red-700 mb-2 flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  문제점
                </h4>
                <ul className="space-y-1">
                  {seoAnalysis.issues.map((issue: string, index: number) => (
                    <li key={index} className="text-sm text-red-600 flex items-center gap-2">
                      <div className="w-1 h-1 bg-red-500 rounded-full" />
                      {issue}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 개선 제안 */}
            {seoAnalysis.suggestions.length > 0 && (
              <div>
                <h4 className="font-medium text-blue-700 mb-2 flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                  개선 제안
                </h4>
                <ul className="space-y-1">
                  {seoAnalysis.suggestions.map((suggestion: string, index: number) => (
                    <li key={index} className="text-sm text-blue-600 flex items-center gap-2">
                      <div className="w-1 h-1 bg-blue-500 rounded-full" />
                      {suggestion}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 재분석 버튼 */}
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={analyzeSeo}
                disabled={isAnalyzing}
                className="flex items-center gap-2"
              >
                <svg className={`w-4 h-4 ${isAnalyzing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                {isAnalyzing ? '분석 중...' : '재분석'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 기본 SEO 설정 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            기본 SEO 설정
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="metaTitle">메타 제목</Label>
            <Input
              id="metaTitle"
              value={settings.metaTitle || ''}
              onChange={(e) => handleInputChange('metaTitle', e.target.value)}
              placeholder="사이트 제목 (60자 이내 권장)"
              maxLength={60}
            />
            <div className="text-xs text-gray-500 mt-1">
              {(settings.metaTitle || '').length}/60자
            </div>
          </div>

          <div>
            <Label htmlFor="metaDescription">메타 설명</Label>
            <Textarea
              id="metaDescription"
              value={settings.metaDescription || ''}
              onChange={(e) => handleInputChange('metaDescription', e.target.value)}
              placeholder="사이트 설명 (160자 이내 권장)"
              maxLength={160}
              rows={3}
            />
            <div className="text-xs text-gray-500 mt-1">
              {(settings.metaDescription || '').length}/160자
            </div>
          </div>

          <div>
            <Label htmlFor="metaKeywords">메타 키워드</Label>
            <div className="flex gap-2">
              <Input
                id="metaKeywords"
                value={settings.metaKeywords || ''}
                onChange={(e) => handleInputChange('metaKeywords', e.target.value)}
                placeholder="키워드1, 키워드2, 키워드3"
              />
              <Button
                type="button"
                variant="outline"
                onClick={generateKeywords}
                className="flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                자동 생성
              </Button>
            </div>
          </div>

          <div>
            <Label htmlFor="canonicalUrl">정규 URL</Label>
            <Input
              id="canonicalUrl"
              value={settings.canonicalUrl || ''}
              onChange={(e) => handleInputChange('canonicalUrl', e.target.value)}
              placeholder="https://example.com/site/your-site"
            />
          </div>

          <div>
            <Label htmlFor="robotsTxt">로봇 메타 태그</Label>
            <Input
              id="robotsTxt"
              value={settings.robotsTxt || ''}
              onChange={(e) => handleInputChange('robotsTxt', e.target.value)}
              placeholder="index, follow"
            />
          </div>
        </CardContent>
      </Card>

      {/* Open Graph (Facebook) 설정 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            Open Graph (Facebook) 설정
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="ogTitle">OG 제목</Label>
            <Input
              id="ogTitle"
              value={settings.ogTitle || ''}
              onChange={(e) => handleInputChange('ogTitle', e.target.value)}
              placeholder="Facebook 공유 시 표시될 제목"
            />
          </div>

          <div>
            <Label htmlFor="ogDescription">OG 설명</Label>
            <Textarea
              id="ogDescription"
              value={settings.ogDescription || ''}
              onChange={(e) => handleInputChange('ogDescription', e.target.value)}
              placeholder="Facebook 공유 시 표시될 설명"
              rows={3}
            />
          </div>

          <div>
            <Label>OG 이미지 (1200x630px 권장)</Label>
            <ImageUpload
              siteId={siteId}
              type="og-image"
              currentImageUrl={settings.ogImageUrl}
              onUploadSuccess={handleImageUpload('ogImageUrl')}
              title="OG 이미지"
              description="소셜 미디어에서 공유될 때 표시되는 이미지입니다."
              acceptedTypes="image/jpeg,image/png,image/webp"
              maxSize={5}
              recommendedSize="1200x630px"
            />
          </div>
        </CardContent>
      </Card>

      {/* Twitter 카드 설정 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
            </svg>
            Twitter 카드 설정
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="twitterTitle">Twitter 제목</Label>
            <Input
              id="twitterTitle"
              value={settings.twitterTitle || ''}
              onChange={(e) => handleInputChange('twitterTitle', e.target.value)}
              placeholder="Twitter 공유 시 표시될 제목"
            />
          </div>

          <div>
            <Label htmlFor="twitterDescription">Twitter 설명</Label>
            <Textarea
              id="twitterDescription"
              value={settings.twitterDescription || ''}
              onChange={(e) => handleInputChange('twitterDescription', e.target.value)}
              placeholder="Twitter 공유 시 표시될 설명"
              rows={3}
            />
          </div>

          <div>
            <Label>Twitter 이미지 (1200x600px 권장)</Label>
            <ImageUpload
              siteId={siteId}
              type="og-image"
              currentImageUrl={settings.twitterImageUrl}
              onUploadSuccess={handleImageUpload('twitterImageUrl')}
              title="트위터 이미지"
              description="트위터에서 공유될 때 표시되는 이미지입니다."
              acceptedTypes="image/jpeg,image/png,image/webp"
              maxSize={5}
              recommendedSize="1200x600px"
            />
          </div>
        </CardContent>
      </Card>

      {/* 고급 설정 */}
      <Card>
        <CardHeader>
          <CardTitle>고급 설정</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="customMetaTags">커스텀 메타 태그</Label>
            <Textarea
              id="customMetaTags"
              value={settings.customMetaTags || ''}
              onChange={(e) => handleInputChange('customMetaTags', e.target.value)}
              placeholder='<meta name="custom" content="value">'
              rows={4}
            />
            <div className="text-xs text-gray-500 mt-1">
              HTML 메타 태그를 직접 입력할 수 있습니다
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 미리보기 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            미리보기
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-4">
            <Button
              variant={previewMode === 'google' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setPreviewMode('google')}
            >
              Google 검색
            </Button>
            <Button
              variant={previewMode === 'facebook' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setPreviewMode('facebook')}
            >
              Facebook
            </Button>
            <Button
              variant={previewMode === 'twitter' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setPreviewMode('twitter')}
            >
              Twitter
            </Button>
          </div>

          {previewMode === 'google' && (
            <div className="border rounded-lg p-4 bg-white">
              <div className="text-blue-600 text-lg hover:underline cursor-pointer">
                {previewData.title}
              </div>
              <div className="text-green-700 text-sm">
                {previewData.url}
              </div>
              <div className="text-gray-600 text-sm mt-1">
                {previewData.description}
              </div>
            </div>
          )}

          {previewMode === 'facebook' && (
            <div className="border rounded-lg overflow-hidden bg-white max-w-md">
              {previewData.image && (
                <img
                  src={previewData.image}
                  alt="OG 이미지"
                  className="w-full h-48 object-cover"
                />
              )}
              <div className="p-4">
                <div className="font-semibold text-gray-900 mb-1">
                  {previewData.title}
                </div>
                <div className="text-gray-600 text-sm">
                  {previewData.description}
                </div>
              </div>
            </div>
          )}

          {previewMode === 'twitter' && (
            <div className="border rounded-lg overflow-hidden bg-white max-w-md">
              {previewData.image && (
                <img
                  src={previewData.image}
                  alt="Twitter 이미지"
                  className="w-full h-48 object-cover"
                />
              )}
              <div className="p-4">
                <div className="font-semibold text-gray-900 mb-1">
                  {previewData.title}
                </div>
                <div className="text-gray-600 text-sm">
                  {previewData.description}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 저장 버튼 */}
      <div className="flex justify-end">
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
              SEO 설정 저장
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

      {/* SEO 도구 링크 */}
      <Card>
        <CardHeader>
          <CardTitle>SEO 도구</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Button
              variant="outline"
              onClick={() => window.open('https://search.google.com/search-console', '_blank')}
              className="flex items-center gap-2 justify-start"
            >
              <ExternalLink className="w-4 h-4" />
              Google Search Console
            </Button>
            <Button
              variant="outline"
              onClick={() => window.open('https://searchadvisor.naver.com', '_blank')}
              className="flex items-center gap-2 justify-start"
            >
              <ExternalLink className="w-4 h-4" />
              네이버 서치어드바이저
            </Button>
            <Button
              variant="outline"
              onClick={() => window.open('https://developers.facebook.com/tools/debug/', '_blank')}
              className="flex items-center gap-2 justify-start"
            >
              <ExternalLink className="w-4 h-4" />
              Facebook 디버거
            </Button>
            <Button
              variant="outline"
              onClick={() => window.open('https://cards-dev.twitter.com/validator', '_blank')}
              className="flex items-center gap-2 justify-start"
            >
              <ExternalLink className="w-4 h-4" />
              Twitter 카드 검증기
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}