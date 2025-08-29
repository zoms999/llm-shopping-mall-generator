// Test script for Gemini integration
import { generateSiteWithGemini } from './src/lib/gemini.js'

const testGemini = async () => {
  try {
    console.log('Testing Gemini integration...')
    
    const result = await generateSiteWithGemini({
      brief: '고급 패션 브랜드를 위한 온라인 쇼핑몰입니다. 세련되고 모던한 디자인으로 프리미엄 의류와 액세서리를 판매합니다.',
      brandName: 'LUXE Fashion',
      styleKeywords: '미니멀, 세련된, 고급스러운'
    })
    
    console.log('Gemini response:', JSON.stringify(result, null, 2))
  } catch (error) {
    console.error('Gemini test error:', error)
  }
}

testGemini()