module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.{ts,tsx}'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/__tests__/**',
  ],
  // Paths from the repository root: both packages have a src/index.ts.
  coverageReporters: ['text', ['lcov', { projectRoot: '../..' }]],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        // Suggests isolatedModules, which would skip type-checking the tests.
        diagnostics: { ignoreCodes: [151002] },
        tsconfig: {
          jsx: 'react',
          esModuleInterop: true,
          module: 'node16',
          moduleResolution: 'node16',
        },
      },
    ],
  },
  setupFilesAfterEnv: ['<rootDir>/src/__tests__/setup.ts'],
  watchman: false,
};
