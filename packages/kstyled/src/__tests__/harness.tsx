/**
 * Runs one source snippet twice: compiled by babel-plugin-kstyled, and as
 * written, so that it goes through the runtime parser.
 */
import { transformSync, type PluginObj } from '@babel/core';
import React from 'react';
import * as ReactNative from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import babelPlugin from '../../../babel-plugin-kstyled/src/index';
import * as kstyled from '../index';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

export type Mode = 'compiled' | 'runtime';
export const MODES: Mode[] = ['compiled', 'runtime'];

export const theme = {
  colors: { primary: '#0A7A55', text: '#111111' },
  space: { sm: 4, md: 12 },
};

/** Transform a module to CommonJS, with or without the kstyled plugin. */
export function build(
  code: string,
  mode: Mode,
  options: Record<string, unknown> = { strict: true }
): string {
  const result = transformSync(code, {
    filename: 'snippet.tsx',
    babelrc: false,
    configFile: false,
    plugins: [
      ...(mode === 'compiled'
        ? [[babelPlugin as () => PluginObj, options] as [any, any]]
        : []),
      '@babel/plugin-transform-modules-commonjs',
    ],
    presets: ['@babel/preset-typescript', '@babel/preset-react'],
  });
  return result?.code || '';
}

/** Run a module and return its exports. */
export function run(
  code: string,
  mode: Mode,
  scope: Record<string, unknown> = {}
): Record<string, any> {
  const modules: Record<string, unknown> = {
    react: React,
    'react-native': ReactNative,
    kstyled,
  };
  const exports: Record<string, any> = {};
  new Function(
    'exports',
    'require',
    'React',
    ...Object.keys(scope),
    build(code, mode)
  )(
    exports,
    (name: string) => {
      if (!(name in modules)) {
        throw new Error(`Unexpected import: ${name}`);
      }
      return modules[name];
    },
    React,
    ...Object.values(scope)
  );
  return exports;
}

const IMPORTS = `
  import { styled, css } from 'kstyled';
  import { View, Text, Pressable, Platform } from 'react-native';
`;

/** Evaluate statements that end by assigning `result`. */
export function evaluate(
  statements: string,
  mode: Mode,
  scope?: Record<string, unknown>
): any {
  return run(`${IMPORTS}${statements}\nexport { result };`, mode, scope).result;
}

/** Render a component and return the props its host element received. */
export function hostProps(
  Component: React.ElementType,
  props: Record<string, unknown> = {}
): Record<string, any> {
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(
      <kstyled.ThemeProvider theme={theme as any}>
        <Component {...props} />
      </kstyled.ThemeProvider>
    );
  });
  const host = renderer.root.find((node) => typeof node.type === 'string');
  return { ...host.props, hostType: host.type };
}

const SPREAD: Array<[string, string[]]> = [];
for (const box of ['padding', 'margin']) {
  // Most specific first: a value that is already set stays.
  SPREAD.push(
    [`${box}Horizontal`, [`${box}Left`, `${box}Right`]],
    [`${box}Vertical`, [`${box}Top`, `${box}Bottom`]],
    [box, [`${box}Top`, `${box}Right`, `${box}Bottom`, `${box}Left`]]
  );
}
for (const part of ['Width', 'Color']) {
  SPREAD.push([
    `border${part}`,
    ['Top', 'Right', 'Bottom', 'Left'].map((side) => `border${side}${part}`),
  ]);
}
SPREAD.push(
  [
    'borderRadius',
    ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(
      (corner) => `border${corner}Radius`
    ),
  ],
  ['gap', ['rowGap', 'columnGap']],
  ['inset', ['top', 'right', 'bottom', 'left']]
);

/**
 * What React Native draws: later styles win, and then a longhand wins over
 * its shorthand whatever the order.
 */
export function effective(style: unknown): Record<string, unknown> {
  const flat: Record<string, unknown> = {
    ...(ReactNative.StyleSheet.flatten(style as any) as object),
  };
  delete flat.__styleId;

  for (const [shorthand, longhands] of SPREAD) {
    if (shorthand in flat) {
      for (const longhand of longhands) {
        if (!(longhand in flat)) {
          flat[longhand] = flat[shorthand];
        }
      }
      delete flat[shorthand];
    }
  }
  for (const key of Object.keys(flat)) {
    if (flat[key] === undefined) {
      delete flat[key];
    }
  }
  return flat;
}
