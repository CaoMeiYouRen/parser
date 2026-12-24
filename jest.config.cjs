process.env.TZ = 'UTC'

module.exports = {
  testEnvironment: 'node',
  testTimeout: 20000,
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^test-helpers$': '<rootDir>/src/test-helpers.js',
    '^cheerio$': '<rootDir>/jest-cheerio-shim.cjs',
  },
  transform: {
    '^.+\\.jsx?$': 'babel-jest',
  },
  transformIgnorePatterns: ['/node_modules/'],
}
