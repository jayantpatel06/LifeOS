// craco.config.js
const path = require("path");
require("dotenv").config();


const webpackConfig = {
  jest: { configure: {moduleNameMapper: {"^lib0/(.*)$":"<rootDir>/node_modules/lib0/dist/$1.cjs"}} },
  eslint: {
    configure: {
      extends: ["plugin:react-hooks/recommended"],
      rules: {
        "react-hooks/rules-of-hooks": "error",
        "react-hooks/exhaustive-deps": "warn",
      },
    },
  },
  devServer: (config) => {
    if (Array.isArray(config.allowedHosts) && !config.allowedHosts[0]) {
      config.allowedHosts = 'auto';
    }
    return config;
  },
  webpack: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
    configure: (webpackConfig) => {
      // Add ignored patterns to reduce watched directories
      webpackConfig.watchOptions = {
        ...webpackConfig.watchOptions,
        ignored: [
          '**/node_modules/**',
          '**/.git/**',
          '**/build/**',
          '**/dist/**',
          '**/coverage/**',
          '**/public/**',
        ],
      };
      return webpackConfig;
    },
  },
};

module.exports = webpackConfig;
