// Pruebas de firestore.rules. Necesitan el emulador de Firestore: npm run test:rules
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/firestore-tests/**/*.test.ts'],
  testTimeout: 30000,
};
