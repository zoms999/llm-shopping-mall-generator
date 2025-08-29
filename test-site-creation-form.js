// Test script to verify site creation form functionality
const { chromium } = require('playwright');

async function testSiteCreationForm() {
  console.log('🧪 Testing Site Creation Form...');
  
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    // Navigate to login page
    await page.goto('http://localhost:3000/login');
    
    // Login with test credentials
    await page.fill('input[type="email"]', 'test@example.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    
    // Wait for dashboard to load
    await page.waitForURL('**/dashboard');
    console.log('✅ Successfully logged in and navigated to dashboard');
    
    // Click "새 사이트 만들기" button
    await page.click('text=새 사이트 만들기');
    console.log('✅ Clicked create site button');
    
    // Wait for modal to appear
    await page.waitForSelector('text=새 쇼핑몰 사이트 만들기');
    console.log('✅ Site creation modal opened');
    
    // Fill out the form
    await page.fill('textarea#brief', '친환경 생활용품을 판매하는 온라인 스토어입니다. 지속가능한 제품들을 통해 환경을 보호하고 건강한 라이프스타일을 제공합니다.');
    await page.fill('input#brandName', 'EcoLife');
    await page.fill('input#styleKeywords', '미니멀, 친환경, 모던');
    console.log('✅ Filled out form fields');
    
    // Test form validation - try submitting with empty brief
    await page.fill('textarea#brief', '');
    await page.click('button[type="submit"]');
    
    // Check for validation error
    const validationError = await page.textContent('.text-red-600');
    if (validationError && validationError.includes('최소 10자')) {
      console.log('✅ Form validation working correctly');
    }
    
    // Fill brief again and submit
    await page.fill('textarea#brief', '친환경 생활용품을 판매하는 온라인 스토어입니다. 지속가능한 제품들을 통해 환경을 보호하고 건강한 라이프스타일을 제공합니다.');
    
    // Submit the form
    await page.click('button[type="submit"]');
    console.log('✅ Submitted site creation form');
    
    // Wait for loading state
    await page.waitForSelector('text=사이트 생성 중...', { timeout: 5000 });
    console.log('✅ Loading state displayed');
    
    // Wait for completion (this might take a while due to Gemini API)
    await page.waitForURL('**/site/**', { timeout: 60000 });
    console.log('✅ Successfully created site and redirected to site page');
    
    console.log('🎉 All tests passed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await browser.close();
  }
}

// Run the test
testSiteCreationForm().catch(console.error);