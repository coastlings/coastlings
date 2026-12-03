import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['tests/**/*.test.ts'],
          exclude: ['tests/**/*.visual.test.ts'],
        },
      },
      {
        // Ganze Bilder und die ganze Vorschau: zu langsam für jede Änderung, deshalb eigens.
        extends: true,
        test: {
          name: 'visual',
          include: ['tests/**/*.visual.test.ts'],
          testTimeout: 180_000,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      // Geprüft wird alles mit Verhalten. Außen vor bleiben die Startskripte, die nur Ein- und
      // Ausgabe verdrahten, die Zeichnungen und die Seite selbst — die prüft der Bildvergleich.
      include: [
        'src/protocol/**',
        'src/adapters/**',
        'src/shared/**',
        'src/server/**',
        'src/cli/**',
        'src/web/sim/**',
        'src/web/model/**',
        'src/web/render/labels.ts',
      ],
      exclude: ['src/server/serve.ts', 'src/cli/coastlings.ts', 'src/cli/report.ts'],
      thresholds: { lines: 90, functions: 90, statements: 90, branches: 80 },
      reporter: ['text-summary'],
    },
  },
});
