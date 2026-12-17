const nextJest = require("next/jest.js");

const createJestConfig = nextJest({
  dir: "./",
});

module.exports = createJestConfig({
  clearMocks: true,
  coverageProvider: "v8",
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
});
