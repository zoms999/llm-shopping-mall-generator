// Test script for the generate-site API endpoint
const testGenerateSite = async () => {
  try {
    // First, login to get session
    const loginResponse = await fetch('http://localhost:3000/api/auth/callback/credentials', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        email: 'test@example.com',
        password: 'password123',
        csrfToken: 'test', // In real scenario, get this from the page
        callbackUrl: 'http://localhost:3000/dashboard',
        json: 'true'
      })
    })

    console.log('Login response status:', loginResponse.status)

    // Test the generate-site endpoint
    const generateResponse = await fetch('http://localhost:3000/api/generate-site', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        brief: '고급 패션 브랜드를 위한 온라인 쇼핑몰입니다. 세련되고 모던한 디자인으로 프리미엄 의류와 액세서리를 판매합니다.',
        brandName: 'LUXE Fashion',
        styleKeywords: '미니멀, 세련된, 고급스러운'
      })
    })

    const result = await generateResponse.json()
    console.log('Generate site response:', result)
    console.log('Status:', generateResponse.status)

  } catch (error) {
    console.error('Test error:', error)
  }
}

testGenerateSite()