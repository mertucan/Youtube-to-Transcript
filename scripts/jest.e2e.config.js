// Jest config for `npm run e2e`: plain Node (real `fetch`), no React Native preset,
// because the jest-expo preset replaces `fetch` with a stub.
module.exports = {
  rootDir: "..",
  testEnvironment: "node",
  testMatch: ["**/scripts/e2e.test.ts"],
  transform: { "\.[jt]sx?$": ["babel-jest", { presets: [require.resolve("babel-preset-expo", { paths: [require.resolve("expo/package.json")] })] }] },
  transformIgnorePatterns: ["node_modules/(?!(@react-native-async-storage)/)"],
  globals: { __DEV__: false },
  testTimeout: 60000,
};
