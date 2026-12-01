import { defineConfig } from '@playwright/test';
import defaults from './playwright.config.mjs';

export default defineConfig({
  ...defaults,
  testMatch: ['critical.spec.mjs', 'scenario-atlas.spec.mjs', 'knowledge-graph.spec.mjs'],
});
