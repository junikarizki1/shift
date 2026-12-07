// Mock environment variables
process.env.SESSION_SECRET = 'test-session-secret'
process.env.ADMIN_PIN_HASH = '$2b$10$testhash' // bcrypt hash for 'test'

// Mock next/headers
jest.mock('next/headers', () => ({
  cookies: () => ({
    get: jest.fn(),
    set: jest.fn(),
    getAll: jest.fn(),
    delete: jest.fn(),
  }),
}))

// Mock bcrypt
jest.mock('bcrypt', () => ({
  compare: jest.fn().mockResolvedValue(true),
  hash: jest.fn().mockResolvedValue('hashed_password'),
}))