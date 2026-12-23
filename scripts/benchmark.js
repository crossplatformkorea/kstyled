#!/usr/bin/env node

/**
 * Time the built packages: compiling, parsing at runtime and rendering.
 *
 *   pnpm build && node scripts/benchmark.js
 *   node scripts/benchmark.js <dir>
 *
 * With <dir>, a folder holding another build as `kstyled-dist` and
 * `plugin-dist`, both builds take turns so that a busy machine slows them
 * alike. Times are the fastest of all rounds, in milliseconds.
 */
const Module = require('node:module');
const path = require('node:path');

process.env.NODE_ENV = 'production';

const root = path.resolve(__dirname, '..');
const fromRuntime = Module.createRequire(
  path.join(root, 'packages/kstyled/package.json')
);
const fromPlugin = Module.createRequire(
  path.join(root, 'packages/babel-plugin-kstyled/package.json')
);
const React = fromRuntime('react');
const TestRenderer = fromRuntime('react-test-renderer');
const babel = fromPlugin('@babel/core');

const flatten = (style) =>
  Array.isArray(style)
    ? Object.assign({}, ...style.map(flatten))
    : style || undefined;
const reactNative = new Proxy(
  { StyleSheet: { create: (styles) => styles, flatten } },
  { get: (target, name) => target[name] || String(name) }
);

// Another build has no node_modules of its own; share ours.
const shared = { 'react-native': reactNative, react: React };
for (const name of ['types', 'template', 'helper-module-imports']) {
  shared[`@babel/${name}`] = fromPlugin(`@babel/${name}`);
}
const load = Module._load;
Module._load = function (request, ...rest) {
  return shared[request] || load.call(this, request, ...rest);
};
console.warn = () => {};

const TEMPLATE = `
  flex-direction: row;
  align-items: center;
  padding: 12px 16px;
  margin-top: 8px;
  border-radius: 8px;
  background-color: \${(p) => p.$active ? '#0A7A55' : '#FFFFFF'};
  opacity: \${(p) => p.$opacity};
  padding-left: \${(p) => p.$pad}px;
`;
const component = (index) =>
  `const C${index} = styled(View)\`${TEMPLATE}  width: ${index}px;\n\`;\n`;
const SOURCE =
  `import { styled } from 'kstyled';\nimport { View } from 'react-native';\n` +
  Array.from({ length: 50 }, (_, index) => component(index)).join('');

function setup(kstyledDir, pluginDir) {
  const kstyled = require(path.join(kstyledDir, 'index.js'));
  const plugin = require(path.join(pluginDir, 'index.js'));
  const compile = (code) =>
    babel.transformSync(code, {
      filename: 'bench.js',
      babelrc: false,
      configFile: false,
      plugins: [plugin.default || plugin],
    }).code;
  const evaluate = (code) =>
    new Function(
      'styled',
      'View',
      '_View',
      '_StyleSheet',
      `${code.replace(/^import .*$/gm, '')}; return C0;`
    )(kstyled.styled, 'View', 'View', reactNative.StyleSheet);

  const compiled = compile(SOURCE);
  const Dynamic = evaluate(compiled);
  const Static = evaluate(
    compile(
      `import { styled } from 'kstyled';\nimport { View } from 'react-native';\nconst C0 = styled(View)\`padding: 12px 16px; opacity: 1;\`;`
    )
  );
  const list = (Component, props) =>
    React.createElement(
      React.Fragment,
      null,
      Array.from({ length: 1000 }, (_, key) =>
        React.createElement(Component, { key, ...props(key) })
      )
    );
  const update = (Component, props) => {
    const renderer = TestRenderer.create(null);
    let tick = 0;
    return () => {
      const element = list(Component, (key) => props(key, tick));
      tick++;
      renderer.unstable_flushSync(() => renderer.update(element));
    };
  };

  return {
    'compile 50 components': () => compile(SOURCE),
    'create 50 compiled components': () => evaluate(compiled),
    'create 50 components at runtime': () => evaluate(SOURCE),
    'render 1000 static components': update(Static, () => ({})),
    'render 1000 dynamic components': update(Dynamic, (key, tick) => ({
      $active: (key + tick) % 2 === 0,
      $opacity: 1,
      $pad: '12',
    })),
    'render 1000 with a style prop': update(Dynamic, () => ({
      $opacity: 1,
      $pad: 12,
      style: { marginTop: 4, padding: 2 },
    })),
  };
}

const builds = {
  current: setup(
    path.join(root, 'packages/kstyled/dist'),
    path.join(root, 'packages/babel-plugin-kstyled/dist')
  ),
};
if (process.argv[2]) {
  const other = path.resolve(process.argv[2]);
  builds.other = setup(
    path.join(other, 'kstyled-dist'),
    path.join(other, 'plugin-dist')
  );
}

const names = Object.keys(builds);
const rows = {};
for (const task of Object.keys(builds.current)) {
  const best = Object.fromEntries(names.map((name) => [name, Infinity]));
  for (let round = 0; round < 150; round++) {
    for (const name of round % 2 ? names : [...names].reverse()) {
      const start = process.hrtime.bigint();
      builds[name][task]();
      const elapsed = Number(process.hrtime.bigint() - start) / 1e6;
      best[name] = Math.min(best[name], elapsed);
    }
  }
  rows[task] = Object.fromEntries(
    names.map((name) => [name, Number(best[name].toFixed(3))])
  );
}
console.table(rows);
// The renderer keeps the process alive.
process.exit(0);
