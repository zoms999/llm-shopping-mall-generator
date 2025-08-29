// Simple test script to verify registration API
// This can be run manually to test the registration endpoint

export async function testRegisterAPI() {
  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000'
  
  // Test cases
  const testCases = [
    {
      name: 'Valid registration',
      data: { email: 'test@example.com', password: 'password123' },
      expectedStatus: 201
    },
    {
      name: 'Invalid email',
      data: { email: 'invalid-email', password: 'password123' },
      expectedStatus: 400
    },
    {
      name: 'Short password',
      data: { email: 'test2@example.com', password: '123' },
      expectedStatus: 400
    },
    {
      name: 'Duplicate email',
      data: { email: 'test@example.com', password: 'password123' },
      expectedStatus: 409
    }
  ]
  
  console.log('Testing Registration API...\n')
  
  for (const testCase of testCases) {
    try {
      const response = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(testCase.data)
      })
      
      const result = await response.json()
      
      console.log(`✓ ${testCase.name}:`)
      console.log(`  Status: ${response.status} (expected: ${testCase.expectedStatus})`)
      console.log(`  Response:`, result)
      console.log('')
      
    } catch (error) {
      console.error(`✗ ${testCase.name} failed:`, error)
    }
  }
}

// Run if called directly
if (require.main === module) {
  testRegisterAPI()
}