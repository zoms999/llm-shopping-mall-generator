# Test Suite Documentation

This document describes the comprehensive test suite implemented for the LLM Shopping Mall Generator project.

## Test Structure

The test suite is organized into the following categories:

### API Endpoint Tests (`src/test/api/`)

#### Authentication Tests (`auth.test.ts`)
- **Registration API Tests**:
  - Successful user registration with valid data
  - Rejection of duplicate email addresses
  - Rate limiting enforcement
  - Input validation (email format, password length)
  - Database error handling

#### Site Generation Tests (`generate-site.test.ts`)
- **Site Creation API Tests**:
  - Successful site generation with Gemini AI
  - Authentication requirement enforcement
  - Rate limiting (3 sites per hour per user)
  - Input validation (brief length, optional fields)
  - Gemini API error handling
  - Unique slug generation for duplicate names
  - Database transaction handling

#### Site Management Tests (`site-management.test.ts`)
- **Site Publishing API Tests**:
  - Site status changes (draft ↔ published)
  - Site ownership validation
  - Rate limiting enforcement
  - Invalid site ID handling
  - Database error handling

### Component Tests (`src/test/components/`)

#### Section Component Tests (`sections.test.tsx`)
- **HeroSection Tests**:
  - Content rendering (headline, subtext, CTA)
  - Background image handling
  - CTA button interactions
  - Optional content handling

- **ProductGridSection Tests**:
  - Product display and filtering
  - Grid layout configuration
  - Product image handling (with/without images)
  - Product tags display
  - Empty state handling

- **CategoryGridSection Tests**:
  - Category display with product counts
  - Category image handling
  - Placeholder for missing images

- **BannerSection Tests**:
  - Banner content rendering
  - Background color application
  - CTA button interactions
  - Minimal banner rendering

- **FooterSection Tests**:
  - Company information display
  - Link rendering with correct hrefs
  - Social media links
  - Minimal footer handling

#### Site Renderer Tests (`SiteRenderer.test.tsx`)
- **Dynamic Rendering Tests**:
  - All section types rendering correctly
  - Section ordering by `order` property
  - Product data passing to ProductGridSection
  - Unknown section type handling
  - Multiple sections of same type
  - Empty site handling

#### Form Component Tests (`forms.test.tsx`)
- **SiteCreationForm Tests**:
  - Form field rendering
  - Input validation (required fields, minimum lengths)
  - Error message display and clearing
  - Successful form submission
  - API error handling
  - Loading states
  - Callback handling (onSuccess, onCancel)
  - Form data updates

## Test Configuration

### Vitest Setup
- **Framework**: Vitest with React Testing Library
- **Environment**: jsdom for DOM simulation
- **Setup File**: `src/test/setup.ts` with global mocks

### Mocking Strategy
- **External Dependencies**: NextAuth, Prisma, Gemini API
- **Environment Variables**: Test-specific values
- **API Calls**: Mocked responses for predictable testing
- **Browser APIs**: window.open for CTA button tests

## Coverage Areas

### Requirements Coverage
The test suite covers all major requirements from the specification:

- **Authentication (1.1-1.4)**: Registration, login validation, error handling
- **Site Generation (2.1-2.4)**: AI integration, data validation, error handling
- **Site Management (3.1-3.4)**: Dashboard functionality, publishing, regeneration
- **Site Rendering (4.1-4.4)**: Public site display, section rendering
- **Security & Rate Limiting (5.1-5.4)**: Request limits, error handling

### Test Types
- **Unit Tests**: Individual component and API function testing
- **Integration Tests**: Component interaction and data flow
- **Error Handling Tests**: Graceful failure scenarios
- **User Interaction Tests**: Form submissions, button clicks
- **Validation Tests**: Input validation and error messages

## Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run specific test files
npm test src/test/api
npm test src/test/components

# Run with UI
npm run test:ui
```

## Test Statistics

- **Total Test Files**: 7
- **Total Tests**: 65
- **API Tests**: 19 tests across 3 files
- **Component Tests**: 43 tests across 3 files
- **Utility Tests**: 3 tests

## Key Testing Patterns

### API Testing
- Mock external dependencies (Prisma, Gemini)
- Test both success and failure scenarios
- Validate request/response formats
- Check authentication and authorization
- Test rate limiting and validation

### Component Testing
- Mock external hooks and dependencies
- Test rendering with various props
- Simulate user interactions
- Validate accessibility and user experience
- Test error states and loading states

### Form Testing
- Test input validation and error messages
- Simulate user typing and form submission
- Test async operations and loading states
- Validate callback functions
- Test form state management

## Best Practices Implemented

1. **Comprehensive Mocking**: All external dependencies properly mocked
2. **Error Scenario Testing**: Both happy path and error cases covered
3. **User-Centric Testing**: Tests focus on user interactions and experiences
4. **Async Testing**: Proper handling of promises and async operations
5. **Accessibility Testing**: Screen reader compatible element queries
6. **Realistic Data**: Test data mirrors real application usage
7. **Isolation**: Each test is independent and can run in any order

This test suite provides confidence in the application's reliability and helps prevent regressions during development.