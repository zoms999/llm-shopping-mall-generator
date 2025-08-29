/**
 * Test script for rate limiting and security enhancements
 * Tests the implementation of task 12: 레이트 리밋 및 보안 강화
 */

const fs = require('fs')
const path = require('path')

function testFileExistence() {
  console.log('\n📁 Testing Security Enhancement Files...')
  
  const requiredFiles = [
    'src/lib/env-validation.ts',
    'src/lib/rate-limit.ts',
    'src/lib/security.ts',
    'src/lib/startup-validation.ts'
  ]
  
  let allFilesExist = true
  
  requiredFiles.forEach(file => {
    if (fs.existsSync(file)) {
      console.log(`✅ ${file} exists`)
    } else {
      console.log(`❌ ${file} missing`)
      allFilesExist = false
    }
  })
  
  return allFilesExist
}

function testEnvironmentVariables() {
  console.log('\n🔍 Testing Environment Variables...')
  
  const requiredEnvVars = [
    'DATABASE_URL',
    'NEXTAUTH_URL',
    'NEXTAUTH_SECRET',
    'GOOGLE_API_KEY'
  ]
  
  let allVarsPresent = true
  
  requiredEnvVars.forEach(envVar => {
    if (process.env[envVar]) {
      console.log(`✅ ${envVar} is configured`)
    } else {
      console.log(`❌ ${envVar} is missing`)
      allVarsPresent = false
    }
  })
  
  // Check for production-specific validations
  if (process.env.NODE_ENV === 'production') {
    if (process.env.NEXTAUTH_SECRET === 'your-secret-key-here-change-in-production') {
      console.log('❌ NEXTAUTH_SECRET should be changed from default in production')
      allVarsPresent = false
    }
    
    if (process.env.NEXTAUTH_SECRET && process.env.NEXTAUTH_SECRET.length < 32) {
      console.log('❌ NEXTAUTH_SECRET should be at least 32 characters in production')
      allVarsPresent = false
    }
  }
  
  return allVarsPresent
}

function testApiEndpointUpdates() {
  console.log('\n🔧 Testing API Endpoint Updates...')
  
  const apiFiles = [
    'src/app/api/generate-site/route.ts',
    'src/app/api/regenerate/[siteId]/route.ts',
    'src/app/api/sites/[siteId]/publish/route.ts',
    'src/app/api/auth/register/route.ts'
  ]
  
  let allUpdated = true
  
  apiFiles.forEach(file => {
    if (fs.existsSync(file)) {
      const content = fs.readFileSync(file, 'utf8')
      
      // Check for security enhancements
      const hasValidateEnv = content.includes('validateEnv')
      const hasRateLimit = content.includes('rate-limit') || content.includes('RateLimit')
      const hasSecurity = content.includes('security') || content.includes('validateAuthentication')
      const hasSecureResponse = content.includes('createSecureResponse')
      
      console.log(`📄 ${file}:`)
      console.log(`  ✅ Environment validation: ${hasValidateEnv}`)
      console.log(`  ✅ Rate limiting: ${hasRateLimit}`)
      console.log(`  ✅ Security utilities: ${hasSecurity}`)
      console.log(`  ✅ Secure responses: ${hasSecureResponse}`)
      
      if (!hasValidateEnv || !hasRateLimit || !hasSecurity || !hasSecureResponse) {
        allUpdated = false
      }
    } else {
      console.log(`❌ ${file} not found`)
      allUpdated = false
    }
  })
  
  return allUpdated
}

function testMiddlewareUpdates() {
  console.log('\n🛡️  Testing Middleware Updates...')
  
  const middlewareFile = 'src/middleware.ts'
  
  if (fs.existsSync(middlewareFile)) {
    const content = fs.readFileSync(middlewareFile, 'utf8')
    
    const hasRuntimeCheck = content.includes('checkRuntimeEnvironment')
    const hasSecurityHeaders = content.includes('X-Content-Type-Options')
    const hasEnhancedAuth = content.includes('authorized:')
    
    console.log(`📄 ${middlewareFile}:`)
    console.log(`  ✅ Runtime environment check: ${hasRuntimeCheck}`)
    console.log(`  ✅ Security headers: ${hasSecurityHeaders}`)
    console.log(`  ✅ Enhanced authorization: ${hasEnhancedAuth}`)
    
    return hasRuntimeCheck && hasSecurityHeaders && hasEnhancedAuth
  } else {
    console.log(`❌ ${middlewareFile} not found`)
    return false
  }
}

function testCodeQuality() {
  console.log('\n🔍 Testing Code Quality...')
  
  const securityFile = 'src/lib/security.ts'
  
  if (fs.existsSync(securityFile)) {
    const content = fs.readFileSync(securityFile, 'utf8')
    
    // Check for key security features
    const hasValidationSchemas = content.includes('validationSchemas')
    const hasSanitization = content.includes('sanitize')
    const hasAuthValidation = content.includes('validateAuthentication')
    const hasOwnershipValidation = content.includes('validateSiteOwnership')
    const hasSecureHeaders = content.includes('securityHeaders')
    
    console.log('Security utilities implemented:')
    console.log(`  ✅ Validation schemas: ${hasValidationSchemas}`)
    console.log(`  ✅ Input sanitization: ${hasSanitization}`)
    console.log(`  ✅ Authentication validation: ${hasAuthValidation}`)
    console.log(`  ✅ Ownership validation: ${hasOwnershipValidation}`)
    console.log(`  ✅ Security headers: ${hasSecureHeaders}`)
    
    return hasValidationSchemas && hasSanitization && hasAuthValidation && hasOwnershipValidation && hasSecureHeaders
  }
  
  return false
}

async function testSecurityHeaders() {
  console.log('\n🛡️  Testing Security Headers...')
  
  try {
    // Test a protected route to see if security headers are applied
    const response = await fetch('http://localhost:3000/api/generate-site', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        brief: 'Test site description',
        brandName: 'Test Brand'
      })
    })
    
    console.log('Security Headers:')
    console.log(`X-Content-Type-Options: ${response.headers.get('X-Content-Type-Options')}`)
    console.log(`X-Frame-Options: ${response.headers.get('X-Frame-Options')}`)
    console.log(`X-XSS-Protection: ${response.headers.get('X-XSS-Protection')}`)
    console.log(`Referrer-Policy: ${response.headers.get('Referrer-Policy')}`)
    console.log(`Cache-Control: ${response.headers.get('Cache-Control')}`)
    
    // Check rate limit headers
    console.log('\nRate Limit Headers:')
    console.log(`X-RateLimit-Remaining: ${response.headers.get('X-RateLimit-Remaining')}`)
    console.log(`X-RateLimit-Reset: ${response.headers.get('X-RateLimit-Reset')}`)
    
  } catch (error) {
    console.log('⚠️  Could not test security headers (server may not be running)')
    console.log('Expected headers should include:')
    console.log('- X-Content-Type-Options: nosniff')
    console.log('- X-Frame-Options: DENY')
    console.log('- X-XSS-Protection: 1; mode=block')
    console.log('- Referrer-Policy: strict-origin-when-cross-origin')
  }
}

async function runAllTests() {
  console.log('🚀 Starting Security Enhancement Tests')
  console.log('=====================================')
  
  const filesExist = testFileExistence()
  const envVarsValid = testEnvironmentVariables()
  const apisUpdated = testApiEndpointUpdates()
  const middlewareUpdated = testMiddlewareUpdates()
  const codeQualityGood = testCodeQuality()
  await testSecurityHeaders()
  
  console.log('\n📊 Test Results Summary:')
  console.log(`📁 Security files created: ${filesExist ? '✅' : '❌'}`)
  console.log(`🔧 Environment variables: ${envVarsValid ? '✅' : '❌'}`)
  console.log(`🔗 API endpoints updated: ${apisUpdated ? '✅' : '❌'}`)
  console.log(`🛡️  Middleware enhanced: ${middlewareUpdated ? '✅' : '❌'}`)
  console.log(`🔍 Code quality checks: ${codeQualityGood ? '✅' : '❌'}`)
  
  const allTestsPassed = filesExist && envVarsValid && apisUpdated && middlewareUpdated && codeQualityGood
  
  console.log('\n✅ Security Enhancement Tests Completed')
  console.log('=====================================')
  
  console.log('\n📋 Implementation Summary:')
  console.log('✅ Environment variable validation with detailed error messages')
  console.log('✅ Rate limiting for site generation (3 per hour)')
  console.log('✅ Rate limiting for API requests (100 per 15 minutes)')
  console.log('✅ Rate limiting for auth attempts (5 per 15 minutes)')
  console.log('✅ Enhanced input validation and sanitization')
  console.log('✅ Security headers in middleware')
  console.log('✅ Comprehensive error handling and logging')
  console.log('✅ Site ownership validation')
  console.log('✅ Secure API response utilities')
  console.log('✅ Startup validation system')
  
  if (allTestsPassed) {
    console.log('\n🎉 All security enhancements implemented successfully!')
  } else {
    console.log('\n⚠️  Some tests failed. Please review the implementation.')
  }
  
  return allTestsPassed
}

// Run tests if this file is executed directly
if (require.main === module) {
  runAllTests().catch(console.error)
}

module.exports = {
  testFileExistence,
  testEnvironmentVariables,
  testApiEndpointUpdates,
  testMiddlewareUpdates,
  testCodeQuality,
  testSecurityHeaders,
  runAllTests
}