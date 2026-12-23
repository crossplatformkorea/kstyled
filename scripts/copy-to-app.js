#!/usr/bin/env node

/**
 * Build kstyled and copy it into the node_modules of another project, to try
 * a change there before publishing.
 *
 *   pnpm kstyled:copy            # ../cpk-ui
 *   pnpm kstyled:copy ../my-app
 */
const { execSync } = require('node:child_process');
const { cpSync, existsSync, realpathSync } = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const target = path.resolve(
  // Where the command was typed; pnpm runs scripts from the package root.
  process.env.INIT_CWD || process.cwd(),
  process.argv[2] || path.join(root, '../cpk-ui')
);
const packages = ['kstyled', 'babel-plugin-kstyled'];

for (const name of packages) {
  if (!existsSync(path.join(target, 'node_modules', name))) {
    console.error(`${name} is not installed in ${target}`);
    process.exit(1);
  }
}

execSync('pnpm --filter kstyled --filter babel-plugin-kstyled build', {
  cwd: root,
  stdio: 'inherit',
});

for (const name of packages) {
  // Follow the link that pnpm and bun leave in node_modules.
  const installed = realpathSync(path.join(target, 'node_modules', name));
  cpSync(
    path.join(root, 'packages', name, 'dist'),
    path.join(installed, 'dist'),
    {
      recursive: true,
    }
  );
}

console.log(
  `Copied to ${target}. Restart its bundler with a cleared cache: the old plugin output is cached.`
);
