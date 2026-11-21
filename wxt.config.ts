import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  publicDir: 'public',
  manifest: ({ browser }) => ({
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    // scripting: the page-level guards are registered at runtime, so sites the user allows can be
    // left out (excludeMatches). Host access comes from the content script matches.
    // No tabs, history, webRequest or notifications permission.
    permissions: ['storage', 'scripting'],
    action: { default_title: '__MSG_extName__' },
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          id: 'popless@granttotinov',
          strict_min_version: '140.0',
          data_collection_permissions: { required: ['none'] },
        },
      },
    }),
  }),
  zip: {
    excludeSources: ['store/**', '.playwright-mcp/**'],
  },
});
