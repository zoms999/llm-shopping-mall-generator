// Simple Node.js script to test the registration API
// Run with: node test-registration.js

const https = require('https');
const http = require('http');

async function testRegistration() {
  const baseUrl = 'http://localhost:3000';
  
  const testCases = [
    {
      name: 'Valid registration',
      data: { email: 'test@example.com', password: 'password123' },
      expectedStatus: 201
    },
    {
      name: 'Invalid email format',
      data: { email: 'invalid-email', password: 'password123' },
      expectedStatus: 400
    },
    {
      name: 'Password too short',
      data: { email: 'test2@example.com', password: '123' },
      expectedStatus: 400
    },
    {
      name: 'Missing email',
      data: { password: 'password123' },
      expectedStatus: 400
    },
    {
      name: 'Missing password',
      data: { email: 'test3@example.com' },
      expectedStatus: 400
    }
  ];

  console.log('Testing Registration API...\n');
  console.log('Make sure the development server is running with: npm run dev\n');

  for (const testCase of testCases) {
    try {
      const response = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(testCase.data)
      });

      const result = await response.json();
      const statusMatch = response.status === testCase.expectedStatus;

      console.log(`${statusMatch ? '✓' : '✗'} ${testCase.name}:`);
      console.log(`  Status: ${response.status} (expected: ${testCase.expectedStatus})`);
      console.log(`  Response:`, JSON.stringify(result, null, 2));
      console.log('');

    } catch (error) {
      console.error(`✗ ${testCase.name} failed:`, error.message);
      console.log('');
    }
  }
}

// Check if fetch is available (Node.js 18+)
if (typeof fetch === 'undefined') {
  console.error('This test requires Node.js 18+ or you can install node-fetch');
  console.log('Run: npm install node-fetch');
  process.exit(1);
}

testRegistration().catch(console.error);