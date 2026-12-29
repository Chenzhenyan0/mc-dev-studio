/**
 * Shared output boundary for the Paper/Spigot plugin generator.
 * The concrete implementation lives in src/shared/modules/pluginproject.ts.
 */
export const PLUGIN_SCAFFOLD_OUTPUT_BOUNDARY = [
  'build.gradle',
  'settings.gradle',
  'gradle.properties',
  'src/main/resources/plugin.yml',
  'src/main/java/<package>/<MainClass>.java',
  'README.md'
] as const
