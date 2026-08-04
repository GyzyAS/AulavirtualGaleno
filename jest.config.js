export default {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  collectCoverageFrom: ['src/**/*.js', '!src/server.js', '!src/models/index.js'],
  coverageDirectory: 'coverage',
  testTimeout: 30000,
  transform: {}
};
