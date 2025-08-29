const fetch = require('node-fetch');

async function testPublishAPI() {
  try {
    // First, let's get the sites to see what we have
    console.log('Testing sites API...');
    
    // Note: In a real test, you'd need to handle authentication
    // For now, this is just to test the API structure
    
    const sitesResponse = await fetch('http://localhost:3000/api/sites');
    console.log('Sites API status:', sitesResponse.status);
    
    if (sitesResponse.ok) {
      const sitesData = await sitesResponse.json();
      console.log('Sites data structure:', JSON.stringify(sitesData, null, 2));
    } else {
      console.log('Sites API error:', await sitesResponse.text());
    }
    
  } catch (error) {
    console.error('Test error:', error.message);
  }
}

testPublishAPI();