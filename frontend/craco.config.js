// craco.config.js
const path = require("path");
require("dotenv").config();


const webpackConfig = {
  jest: {
    configure: (jestConfig) => ({
      ...jestConfig,
      moduleNameMapper: {
        ...jestConfig.moduleNameMapper,
        "^@/(.*)$": "<rootDir>/src/$1",
        "^lib0/hash/(.*)$": "<rootDir>/node_modules/lib0/dist/$1.cjs",
        "^lib0/(.*)$": "<rootDir>/node_modules/lib0/dist/$1.cjs",
        "^yjs$": "<rootDir>/node_modules/yjs/dist/yjs.cjs",
        "^@tiptap/pm/(.*)$": "<rootDir>/node_modules/@tiptap/pm/dist/$1/index.cjs",
        "^@tiptap/core/jsx-runtime$": "<rootDir>/node_modules/@tiptap/core/dist/jsx-runtime/jsx-runtime.cjs",
        "^@tiptap/core/jsx-dev-runtime$": "<rootDir>/node_modules/@tiptap/core/dist/jsx-runtime/jsx-runtime.cjs",
        "^@tiptap/react/menus$": "<rootDir>/node_modules/@tiptap/react/dist/menus/index.cjs",
        "^@radix-ui/primitive/is-development$": "<rootDir>/node_modules/@radix-ui/primitive/dist/internal/is-development.false.js",
      },
      transformIgnorePatterns: [
        "[/\\\\]node_modules[/\\\\](?!.*(?:lowlight|devlop|@tiptap/extension-emoji|emoji-regex|is-emoji-supported|uuid|highlight\\.js)).+\\.(js|jsx|mjs|cjs|ts|tsx)$",
        "^.+\\.module\\.(css|sass|scss)$",
      ],
    }),
  },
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
      // This package ships a map referencing a missing TypeScript source.
      const maps = webpackConfig.module.rules.find(rule => rule.loader?.includes('source-map-loader'));
      if (maps) maps.exclude = [maps.exclude, /is-emoji-supported/].filter(Boolean);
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
