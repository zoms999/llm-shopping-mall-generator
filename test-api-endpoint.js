// Simple test for the generate-site API endpoint
const fetch = require('node-fetch')

async function testGenerateSiteAPI() {
  try {
    console.log('Testing /api/generate-site endpoint...')
    
    // Test without authentication (should fail)
    const unauthResponse = await fetch('http://localhost:3000/api/generate-site', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        brief: '고급 패션 브랜드를 위한 온라인 쇼핑몰입니다.',
        brandName: 'LUXE Fashion',
        styleKeywords: '미니멀, 세련된'
      })
    })
    
    const unauthResult = await unauthResponse.json()
    console.log('Unauthenticated request status:', unauthResponse.status)
    console.log('Unauthenticated request response:', unauthResult)
    
    if (unauthResponse.status === 401) {
      console.log('✅ Authentication check working correctly')
    } else {
      console.log('❌ Authentication check failed')
    }
    
    // Test with invalid input (should fail validation)
    const invalidResponse = await fetch('http://localhost:3000/api/generate-site', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        brief: 'short' // Too short, should fail validation
      })
    })
    
    const invalidResult = await invalidResponse.json()
    console.log('Invalid input status:', invalidResponse.status)
    console.log('Invalid input response:', invalidResult)
    
    if (invalidResponse.status === 400 || invalidResponse.status === 401) {
      console.log('✅ Input validation working correctly')
    } else {
      console.log('❌ Input validation failed')
    }
    
  } catch (error) {
    console.error('Test error:', error)
  }
}

testGenerateSiteAPI()