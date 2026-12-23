/**
 * The same CSS must give the same React Native style whether babel-plugin-
 * kstyled compiled it or the runtime parsed it. Every row runs both ways, as a
 * styled component and (unless it reads props) as a css`` style.
 */
import React from 'react';
import { StyleSheet } from 'react-native';
import {
  MODES,
  effective,
  evaluate,
  hostProps,
  theme,
  type Mode,
} from './harness';

interface Row {
  css: string;
  style: Record<string, unknown>;
  /** Statements before the template. */
  setup?: string;
  /** Rows with props are only run as styled components. */
  props?: Record<string, unknown>;
}

const sides = (prefix: string, values: unknown[], suffix = '') => {
  const [top, right = top, bottom = top, left = right] = values;
  return {
    [`${prefix}Top${suffix}`]: top,
    [`${prefix}Right${suffix}`]: right,
    [`${prefix}Bottom${suffix}`]: bottom,
    [`${prefix}Left${suffix}`]: left,
  };
};
const radii = (tl: unknown, tr = tl, br = tl, bl = tr) => ({
  borderTopLeftRadius: tl,
  borderTopRightRadius: tr,
  borderBottomRightRadius: br,
  borderBottomLeftRadius: bl,
});

const TABLE: Record<string, Row[]> = {
  'box shorthands': [
    { css: 'padding: 8px;', style: { padding: 8 } },
    { css: 'padding: 4px 8px;', style: sides('padding', [4, 8]) },
    { css: 'padding: 1px 2px 3px;', style: sides('padding', [1, 2, 3]) },
    { css: 'padding: 1px 2px 3px 4px;', style: sides('padding', [1, 2, 3, 4]) },
    { css: 'margin: 0 auto;', style: sides('margin', [0, 'auto']) },
    { css: 'margin: -4px 5% .5px;', style: sides('margin', [-4, '5%', 0.5]) },
    {
      css: 'padding-vertical: 4px 8px;',
      style: { paddingTop: 4, paddingBottom: 8 },
    },
    {
      css: 'margin-block: 4px 8px;',
      style: { marginBlockStart: 4, marginBlockEnd: 8 },
    },
    { css: 'padding-inline: 4px;', style: { paddingInline: 4 } },
    { css: 'inset: 0;', style: { inset: 0 } },
    {
      css: 'inset-inline: ${"4px 8px"};',
      style: { insetInlineStart: 4, insetInlineEnd: 8 },
    },
    {
      css: 'inset-block: ${"4px 8px"};',
      style: { insetBlockStart: 4, insetBlockEnd: 8 },
    },
    {
      css: 'inset: 0 10px;',
      style: { top: 0, right: 10, bottom: 0, left: 10 },
    },
    { css: 'gap: 8px;', style: { gap: 8 } },
    { css: 'gap: 8px 4px;', style: { rowGap: 8, columnGap: 4 } },
  ],
  borders: [
    { css: 'border-radius: 8px;', style: { borderRadius: 8 } },
    { css: 'border-radius: 8px 4px;', style: radii(8, 4) },
    { css: 'border-radius: 1px 2px 3px 4px;', style: radii(1, 2, 3, 4) },
    { css: 'border-width: 1px 2px;', style: sides('border', [1, 2], 'Width') },
    {
      css: 'border-color: red rgba(0, 0, 0, 0.5);',
      style: sides('border', ['red', 'rgba(0, 0, 0, 0.5)'], 'Color'),
    },
    {
      css: 'border: 1px solid #ccc;',
      style: { borderWidth: 1, borderStyle: 'solid', borderColor: '#ccc' },
    },
    {
      css: 'border: 2px dashed rgb(1, 2, 3);',
      style: {
        borderWidth: 2,
        borderStyle: 'dashed',
        borderColor: 'rgb(1, 2, 3)',
      },
    },
    { css: 'border: none;', style: { borderWidth: 0 } },
    { css: 'border: 0;', style: { borderWidth: 0 } },
    {
      css: 'border-bottom: 1px solid red;',
      style: { borderBottomWidth: 1, borderBottomColor: 'red' },
    },
    {
      css: 'border: 1px solid ${"red"};',
      style: { borderWidth: 1, borderStyle: 'solid', borderColor: 'red' },
    },
    {
      css: 'border: ${2}px solid ${"red"};',
      style: { borderWidth: 2, borderStyle: 'solid', borderColor: 'red' },
    },
    { css: 'border: ${0};', style: { borderWidth: 0 } },
    { css: 'border-top: ${0};', style: { borderTopWidth: 0 } },
    { css: 'outline: ${0};', style: { outlineWidth: 0 } },
    // As PlatformColor returns.
    {
      css: 'background: ${{ semantic: ["label"] }};',
      style: { backgroundColor: { semantic: ['label'] } },
    },
    { css: 'border-radius: ${8}px ${4}px;', style: radii(8, 4) },
    { css: 'border-radius: ${"8px 4px"};', style: radii(8, 4) },
  ],
  flex: [
    { css: 'flex: 1;', style: { flex: 1 } },
    {
      css: 'flex: 1 1 auto;',
      style: { flex: 0, flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
    },
    {
      css: 'flex: 0 0 48px;',
      style: { flex: 0, flexGrow: 0, flexShrink: 0, flexBasis: 48 },
    },
    {
      css: 'flex: 2 0;',
      style: { flex: 0, flexGrow: 2, flexShrink: 0, flexBasis: 0 },
    },
    {
      css: 'flex: 1 30%;',
      style: { flex: 0, flexGrow: 1, flexShrink: 1, flexBasis: '30%' },
    },
    {
      css: 'flex: none;',
      style: { flex: 0, flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
    },
    // With `flex: 1` left in place, Yoga would take the auto basis as 0.
    {
      css: 'flex: 1; flex: none;',
      style: { flex: 0, flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
    },
    {
      css: 'flex: 1; flex: ${"none"};',
      style: { flex: 0, flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
    },
    { css: 'flex: none; flex: 1;', style: { flex: 1 } },
    {
      css: 'flex: ${"0 1 auto"};',
      style: { flex: 0, flexGrow: 0, flexShrink: 1, flexBasis: 'auto' },
    },
    {
      css: 'flex-flow: row wrap;',
      style: { flexDirection: 'row', flexWrap: 'wrap' },
    },
  ],
  text: [
    { css: 'font-weight: 600;', style: { fontWeight: '600' } },
    { css: 'font-weight: ${600};', style: { fontWeight: '600' } },
    { css: 'font-weight: ${"600"};', style: { fontWeight: '600' } },
    { css: "font-family: 'Open Sans';", style: { fontFamily: 'Open Sans' } },
    {
      css: 'font-family: "Open Sans", serif;',
      style: { fontFamily: '"Open Sans", serif' },
    },
    { css: "font-family: 'A', 'B';", style: { fontFamily: "'A', 'B'" } },
    { css: "font-family: ${'Inter'};", style: { fontFamily: 'Inter' } },
    {
      css: 'font: italic 700 16px/24px Inter;',
      style: {
        fontStyle: 'italic',
        fontWeight: '700',
        fontSize: 16,
        lineHeight: 24,
        fontFamily: 'Inter',
      },
    },
    {
      css: "font: 20px/1.5 'Open Sans';",
      style: {
        fontStyle: 'normal',
        fontWeight: 'normal',
        fontSize: 20,
        lineHeight: 30,
        fontFamily: 'Open Sans',
      },
    },
    {
      css: 'font-style: italic; font-weight: 700; font: 16px Inter;',
      style: {
        fontStyle: 'normal',
        fontWeight: 'normal',
        fontSize: 16,
        fontFamily: 'Inter',
      },
    },
    {
      css: 'font-variant: small-caps tabular-nums;',
      style: { fontVariant: ['small-caps', 'tabular-nums'] },
    },
    {
      css: 'font-variant: ${"tabular-nums"};',
      style: { fontVariant: ['tabular-nums'] },
    },
    {
      css: 'text-decoration: underline;',
      style: { textDecorationLine: 'underline' },
    },
    {
      css: 'text-decoration: ${"underline"};',
      style: { textDecorationLine: 'underline' },
    },
    {
      css: 'text-decoration: line-through underline;',
      style: { textDecorationLine: 'underline line-through' },
    },
    {
      css: 'text-decoration: underline dotted red;',
      style: {
        textDecorationLine: 'underline',
        textDecorationStyle: 'dotted',
        textDecorationColor: 'red',
      },
    },
    {
      css: 'text-shadow: 1px 2px 3px red;',
      style: {
        textShadowOffset: { width: 1, height: 2 },
        textShadowRadius: 3,
        textShadowColor: 'red',
      },
    },
    {
      css: 'include-font-padding: false;',
      style: { includeFontPadding: false },
    },
    {
      css: 'include-font-padding: ${false};',
      style: { includeFontPadding: false },
    },
    { css: 'letter-spacing: -.5px;', style: { letterSpacing: -0.5 } },
  ],
  'shadows and transforms': [
    {
      css: 'shadow-offset: 0px 2px;',
      style: { shadowOffset: { width: 0, height: 2 } },
    },
    {
      css: 'shadow-offset: 0 ${3}px;',
      style: { shadowOffset: { width: 0, height: 3 } },
    },
    {
      css: 'shadow-offset: ${"1px 2px"};',
      style: { shadowOffset: { width: 1, height: 2 } },
    },
    {
      css: 'shadow-offset: ${{ width: 1, height: "2px" }};',
      style: { shadowOffset: { width: 1, height: 2 } },
    },
    {
      css: 'box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);',
      style: { boxShadow: '0 2px 4px rgba(0, 0, 0, 0.2)' },
    },
    {
      css: 'transform: translateY(-9px) scale(1.05) rotate(2deg);',
      style: {
        transform: [{ translateY: -9 }, { scale: 1.05 }, { rotate: '2deg' }],
      },
    },
    {
      css: 'transform: translate(10px, 50%);',
      style: { transform: [{ translateX: 10 }, { translateY: '50%' }] },
    },
    {
      css: 'transform: scale(1.5, 2);',
      style: { transform: [{ scaleX: 1.5 }, { scaleY: 2 }] },
    },
    {
      css: 'transform: skew(10deg, 5deg);',
      style: { transform: [{ skewX: '10deg' }, { skewY: '5deg' }] },
    },
    {
      css: 'transform: rotate(0);',
      style: { transform: [{ rotate: '0deg' }] },
    },
    {
      css: 'transform: matrix(1, 2, 3, 4, 5, 6);',
      style: {
        transform: [
          { matrix: [1, 2, 0, 0, 3, 4, 0, 0, 0, 0, 1, 0, 5, 6, 0, 1] },
        ],
      },
    },
    { css: 'transform: none;', style: { transform: [] } },
    {
      css: 'transform: rotate(${45}deg) translateX(${"4px"});',
      style: { transform: [{ rotate: '45deg' }, { translateX: 4 }] },
    },
    {
      css: 'transform: translateX(${10}%);',
      style: { transform: [{ translateX: '10%' }] },
    },
    { css: 'transform: ${"scale(2)"};', style: { transform: [{ scale: 2 }] } },
    {
      css: 'transform: ${"scale(2)"} rotate(1deg);',
      style: { transform: [{ scale: 2 }, { rotate: '1deg' }] },
    },
    {
      css: "transform: ${[{ translateX: '10px' }, { scale: 1.5 }]};",
      style: { transform: [{ translateX: 10 }, { scale: 1.5 }] },
    },
    {
      css: 'transform-origin: top left;',
      style: { transformOrigin: 'top left' },
    },
  ],
  values: [
    { css: 'width: 16; height: 1.5px;', style: { width: 16, height: 1.5 } },
    { css: 'opacity: .5;', style: { opacity: 0.5 } },
    { css: 'opacity: ${".5"};', style: { opacity: 0.5 } },
    {
      css: 'width: 2em; height: 1.5REM; top: 12pt;',
      style: { width: 2, height: 1.5, top: 12 },
    },
    {
      css: 'width: 50%; height: auto;',
      style: { width: '50%', height: 'auto' },
    },
    { css: 'width: ${50}%;', style: { width: '50%' } },
    { css: 'width: ${"50%"};', style: { width: '50%' } },
    { css: 'width: ${"50%"}%;', style: { width: '50%' } },
    { css: 'width: ${undefined}%;', style: {} },
    { css: 'height: ${50}vh;', style: { height: '50vh' } },
    { css: 'height: 50vh;', style: { height: '50vh' } },
    { css: 'width: ${16}px;', style: { width: 16 } },
    { css: 'width: ${"16px"};', style: { width: 16 } },
    { css: 'width: ${"16px"}px;', style: { width: 16 } },
    { css: 'margin-top: -${8}px;', style: { marginTop: -8 } },
    { css: 'color: ${false}; opacity: ${null};', style: { opacity: null } },
    { css: 'color: ${""};', style: {} },
    {
      css: 'color: rgba(0, 0, 0, 0.5);',
      style: { color: 'rgba(0, 0, 0, 0.5)' },
    },
    {
      css: 'color: hsl(120 50% 50% / 0.5);',
      style: { color: 'hsl(120 50% 50% / 0.5)' },
    },
    {
      css: 'color: rgba(${1}, ${2}, 3, ${0.5});',
      style: { color: 'rgba(1, 2, 3, 0.5)' },
    },
    { css: 'color: red !important;', style: { color: 'red' } },
    { css: 'background: red;', style: { backgroundColor: 'red' } },
    { css: 'background: ${"red"};', style: { backgroundColor: 'red' } },
    { css: 'aspect-ratio: 16 / 8;', style: { aspectRatio: 2 } },
    { css: 'aspect-ratio: ${16} / ${8};', style: { aspectRatio: 2 } },
  ],
  syntax: [
    { css: 'color: red', style: { color: 'red' } },
    {
      css: '/* note */ color: red; /* a: b; */ opacity: 1;',
      style: { color: 'red', opacity: 1 },
    },
    {
      css: 'width: 100px; // 100 dp\n height: 50px; // it is 50; not 60\n',
      style: { width: 100, height: 50 },
    },
    { css: '/* ${1} */ opacity: ${0.5};', style: { opacity: 0.5 } },
    { css: 'color: /* was blue */ red;', style: { color: 'red' } },
    { css: 'color: red;;\n;opacity: 1;', style: { color: 'red', opacity: 1 } },
    {
      css: 'font-family: "a;b"; opacity: 1;',
      style: { fontFamily: 'a;b', opacity: 1 },
    },
    {
      css: 'background-image: url(data:image/png;base64,AA//); opacity: 1;',
      style: { backgroundImage: 'url(data:image/png;base64,AA//)', opacity: 1 },
    },
    {
      css: 'Background-Color: red; borderRadius: 4px;',
      style: { backgroundColor: 'red', borderRadius: 4 },
    },
    {
      css: 'box-shadow:\n  0 1px 2px red,\n  0 2px 4px blue;',
      style: { boxShadow: '0 1px 2px red, 0 2px 4px blue' },
    },
    {
      css: '&:hover { color: blue; opacity: 0; }\n color: red;',
      style: { color: 'red' },
    },
    { css: '', style: {} },
  ],
  'declaration order': [
    {
      css: 'border-top: ${"1px solid red"}; border: ${"2px solid"};',
      style: { borderWidth: 2, borderStyle: 'solid' },
    },
    // A shorthand also resets what it leaves out.
    {
      css: '${{ lineHeight: 20 }}; font: ${"12px Arial"};',
      style: {
        fontStyle: 'normal',
        fontWeight: 'normal',
        fontSize: 12,
        fontFamily: 'Arial',
      },
    },
    {
      css: '${{ paddingInlineStart: 9 }}; padding: ${"1px 2px"};',
      style: sides('padding', [1, 2]),
    },
    {
      css: 'top: 4px; inset-block: 1px 2px;',
      style: { insetBlockStart: 1, insetBlockEnd: 2 },
    },
    {
      css: 'margin: 3px 4px; margin-block: ${"1px 2px"};',
      style: {
        marginLeft: 4,
        marginRight: 4,
        marginBlockStart: 1,
        marginBlockEnd: 2,
      },
    },
    {
      css: 'inset-block-start: 4px; inset-block: 8px;',
      style: { insetBlock: 8 },
    },
    { css: 'left: 4px; inset-inline: ${8}px;', style: { insetInline: 8 } },
    {
      css: 'inset-block: ${"1px 2px"}; inset-block-start: 6px;',
      style: { insetBlockStart: 6, insetBlockEnd: 2 },
    },
    {
      css: 'border-block-start-color: red; border-block-color: blue;',
      style: { borderBlockColor: 'blue' },
    },
    {
      css: 'border-bottom: 1px solid ${"red"}; border: none;',
      style: { borderWidth: 0, borderBottomColor: 'red' },
    },
    {
      css: 'border-top: 1px dashed ${"red"}; border: 2px solid blue;',
      style: { borderWidth: 2, borderStyle: 'solid', borderColor: 'blue' },
    },
    {
      css: 'text-decoration: ${"underline red"}; text-decoration-color: blue;',
      style: { textDecorationLine: 'underline', textDecorationColor: 'blue' },
    },
    { css: 'color: red; color: blue;', style: { color: 'blue' } },
    { css: 'padding-top: 4px; padding: 8px;', style: { padding: 8 } },
    {
      css: 'padding: 8px; padding-top: 4px;',
      style: { ...sides('padding', [4, 8, 8, 8]) },
    },
    {
      css: 'padding: 8px 12px; padding-horizontal: 4px;',
      style: sides('padding', [8, 4]),
    },
    {
      css: 'padding: ${8}px; padding-top: 4px;',
      style: sides('padding', [4, 8, 8, 8]),
    },
    { css: 'padding-top: 4px; padding: ${8}px;', style: { padding: 8 } },
    { css: 'color: ${"red"}; color: blue;', style: { color: 'blue' } },
    { css: 'padding-left: ${1}px; padding: 8px;', style: { padding: 8 } },
    {
      css: 'border-top-width: 4px; border-width: ${1}px;',
      style: { borderWidth: 1 },
    },
    {
      css: 'border-width: ${1}px; border-top-width: 4px;',
      style: sides('border', [4, 1, 1, 1], 'Width'),
    },
    {
      css: 'border: 1px solid red; border-color: ${"blue"};',
      style: { borderWidth: 1, borderStyle: 'solid', borderColor: 'blue' },
    },
    {
      css: 'margin: ${"4px 8px"}; margin-left: 0;',
      style: sides('margin', [4, 8, 4, 0]),
    },
  ],
  interpolations: [
    { css: 'padding: ${4}px ${"8px"};', style: sides('padding', [4, 8]) },
    { css: 'padding: 2px ${4}px;', style: sides('padding', [2, 4]) },
    { css: 'padding: ${"12px 24px"};', style: sides('padding', [12, 24]) },
    {
      css: 'width: ${wide}px;',
      setup: 'const wide = () => 12;',
      style: { width: 12 },
    },
    {
      css: 'border: 1px solid ${tone};',
      setup: 'const tone = () => "red";',
      style: { borderWidth: 1, borderStyle: 'solid', borderColor: 'red' },
    },
    {
      css: 'width: ${p.size}px;',
      setup: 'const p = { size: 7 };',
      style: { width: 7 },
    },
    {
      css: '${mixin}\n color: red;',
      setup: 'const mixin = "padding: 4px 8px; opacity: 1";',
      style: { ...sides('padding', [4, 8]), opacity: 1, color: 'red' },
    },
    {
      css: '${mixin};\n color: red;',
      setup: 'const mixin = css`opacity: 1; color: blue;`;',
      style: { opacity: 1, color: 'red' },
    },
    {
      css: 'color: red; ${mixin}',
      setup: 'const mixin = { color: "blue", padding: "4px" };',
      style: { color: 'blue', padding: 4 },
    },
    {
      css: '${false}\n ${undefined}\n color: red; ${null}',
      style: { color: 'red' },
    },
    {
      css: "${Platform.OS === 'ios' && `\n shadow-opacity: 0.1;\n shadow-radius: 8px;\n`}\n ${Platform.OS === 'android' && 'elevation: 4;'}",
      style: { shadowOpacity: 0.1, shadowRadius: 8 },
    },
    {
      css: 'margin-${side}: 4px; color: red;',
      setup: 'const side = "left";',
      style: { marginLeft: 4, color: 'red' },
    },
  ],
  props: [
    {
      css: 'color: ${(p) => p.theme.colors.primary};',
      props: {},
      style: { color: '#0A7A55' },
    },
    {
      css: 'color: ${({ theme }) => theme.colors.text};',
      props: {},
      style: { color: '#111111' },
    },
    {
      css: 'padding: ${(p) => p.theme.space.sm}px ${(p) => p.theme.space.md}px;',
      props: {},
      style: sides('padding', [4, 12]),
    },
    {
      css: "color: ${(p) => p.$a ? (p.$b ? 'red' : 'blue') : p.$c ? 'green' : 'gray'};",
      props: { $a: true },
      style: { color: 'blue' },
    },
    {
      css: 'color: ${function (p) { return p.$tone; }};',
      props: { $tone: 'red' },
      style: { color: 'red' },
    },
    {
      css: 'color: ${tone}; border: ${wide}px solid ${tone};',
      setup: 'const tone = (p) => p.$tone; const wide = (p) => p.$wide;',
      props: { $tone: 'red', $wide: 2 },
      style: {
        color: 'red',
        borderWidth: 2,
        borderStyle: 'solid',
        borderColor: 'red',
      },
    },
    {
      css: 'width: ${(p) => p.$percent}%;',
      props: { $percent: 40 },
      style: { width: '40%' },
    },
    {
      css: 'color: red; ${(p) => p.$on && css`color: blue; padding: ${p.$pad}px;`}',
      props: { $on: true, $pad: 3 },
      style: { color: 'blue', padding: 3 },
    },
    {
      css: 'color: red; ${(p) => p.$on && css`color: blue;`}',
      props: {},
      style: { color: 'red' },
    },
    {
      css: 'width: ${({ $w }) => p.size + $w}px;',
      setup: 'const p = { size: 7 };',
      props: { $w: 1 },
      style: { width: 8 },
    },
    {
      css: 'transform: rotate(${(p) => p.$deg}deg) scale(${(p) => p.$scale});',
      props: { $deg: 45, $scale: '1.5' },
      style: { transform: [{ rotate: '45deg' }, { scale: 1.5 }] },
    },
  ],
};

describe('compiled and runtime parity', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  for (const [group, rows] of Object.entries(TABLE)) {
    describe(group, () => {
      for (const { css, style, setup = '', props } of rows) {
        const name = `${setup} ${css || '(empty)'}`.replace(/\s+/g, ' ').trim();

        test.each(MODES)(`%s styled: ${name.replace(/%/g, '%%')}`, (mode) => {
          const Component = evaluate(
            `${setup}\nconst result = styled(View)\`${css}\`;`,
            mode
          );
          expect(effective(hostProps(Component, props).style)).toEqual(
            effective(style)
          );
        });

        if (!props) {
          test.each(MODES)(`%s css: ${name.replace(/%/g, '%%')}`, (mode) => {
            const result = evaluate(
              `${setup}\nconst result = css\`${css}\`;`,
              mode
            );
            expect(effective(result)).toEqual(effective(style));
          });
        }
      }
    });
  }
});

describe('random declaration mixes', () => {
  // Fixed seed, so a failure names a template that fails again.
  let seed = 20260711;
  const random = (limit: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed % limit;
  };
  const pool = Object.values(TABLE)
    .flat()
    .filter(({ setup, props, css }) => !setup && !props && /[;}]\s*$/.test(css))
    .map(({ css }) => css);

  test('compile to what the runtime parses', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    for (let round = 0; round < 150; round++) {
      const css = Array.from(
        { length: 2 + random(5) },
        () => pool[random(pool.length)]
      ).join('\n');
      const [compiled, runtime] = MODES.map((mode) =>
        effective(
          hostProps(evaluate(`const result = styled(View)\`${css}\`;`, mode))
            .style
        )
      );
      expect({ css, style: compiled }).toEqual({ css, style: runtime });
      expect({
        css,
        style: effective(evaluate(`const result = css\`${css}\`;`, 'compiled')),
      }).toEqual({ css, style: runtime });
    }
    warn.mockRestore();
  });
});

test('compiled values may be declared later in the module', () => {
  // The documentation says that plain values are read on each render. Reading
  // them at the definition instead would throw here.
  const Component = evaluate(
    'const result = styled(View)`width: ${size}px;`; const size = 4;',
    'compiled'
  );
  expect(effective(hostProps(Component).style)).toEqual({ width: 4 });
});

describe.each(MODES)('component contract (%s)', (mode: Mode) => {
  const styleOf = (Component: React.ElementType, props = {}) =>
    effective(hostProps(Component, props).style);

  test('a child overrides what its parent sets', () => {
    const cases: Array<[string, string, Record<string, unknown>]> = [
      ['padding: 4px 8px;', 'padding: 16px;', { padding: 16 }],
      [
        'padding-left: 4px;',
        'padding-horizontal: 9px;',
        { paddingHorizontal: 9 },
      ],
      ['border-radius: 8px 4px;', 'border-radius: 2px;', { borderRadius: 2 }],
      [
        'color: ${(p) => p.theme.colors.text};',
        'color: red;',
        { color: 'red' },
      ],
      [
        'padding: ${() => 8}px;',
        'padding-top: 1px;',
        sides('padding', [1, 8, 8, 8]),
      ],
      ['padding-top: ${() => 8}px;', 'padding: 1px;', { padding: 1 }],
      [
        'border-top-width: 4px;',
        'border-width: ${() => 1}px;',
        { borderWidth: 1 },
      ],
      [
        'padding: ${() => 1}px; padding-top: ${() => 2}px;',
        'padding: ${() => 3}px;',
        { padding: 3 },
      ],
      [
        'border: 1px solid red;',
        'border: ${() => 0};',
        {
          borderWidth: 0,
          borderStyle: 'solid',
          borderColor: 'red',
        },
      ],
      [
        'top: 0; bottom: 0;',
        'inset-block: 8px;',
        {
          top: 8,
          bottom: 8,
          insetBlock: 8,
        },
      ],
      [
        'flex: 1;',
        'flex: none;',
        { flex: 0, flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
      ],
      [
        'flex: 1 1 auto;',
        'flex: 1;',
        { flex: 1, flexGrow: 1, flexShrink: 1, flexBasis: 0 },
      ],
    ];

    for (const [parent, child, expected] of cases) {
      const Child = evaluate(
        `const Parent = styled(View)\`${parent}\`;
         const result = styled(Parent)\`${child}\`;`,
        mode
      );
      expect([parent, child, styleOf(Child)]).toEqual([
        parent,
        child,
        effective(expected),
      ]);
    }
  });

  test('a grandchild keeps what the levels between it set', () => {
    const Component = evaluate(
      `const A = styled(View)\`color: \${() => 'red'}; opacity: \${() => 0.1};\`;
       const B = styled(A)\`color: blue;\`;
       const result = styled(B)\`width: \${() => 1}px;\`;`,
      mode
    );
    expect(styleOf(Component)).toEqual({
      color: 'blue',
      opacity: 0.1,
      width: 1,
    });
  });

  test('the style prop overrides everything', () => {
    const Component = evaluate(
      `const result = styled(View)\`
         padding: 4px 8px;
         border-top-left-radius: 8px;
         border-top-width: \${(p) => 4}px;
       \`;`,
      mode
    );
    expect(
      styleOf(Component, {
        style: [{ padding: 1 }, null, { borderRadius: 2, borderWidth: 3 }],
      })
    ).toEqual(effective({ padding: 1, borderRadius: 2, borderWidth: 3 }));
  });

  test('one style object follows React Native, several follow their order', () => {
    const Component = evaluate(
      'const result = styled(View)`padding: 1px 2px; margin: 3px;`;',
      mode
    );
    expect(
      styleOf(Component, {
        style: { paddingHorizontal: 16, marginTop: 5, padding: 8, margin: 4 },
      })
    ).toEqual({
      ...sides('padding', [8, 16]),
      ...sides('margin', [5, 4, 4]),
    });
    expect(
      styleOf(Component, { style: [{ paddingTop: 4 }, { padding: 8 }] })
    ).toEqual({ ...sides('padding', [8]), ...sides('margin', [3]) });
  });

  test('a style function receives the interaction state', () => {
    for (const css of ['opacity: 1;', 'opacity: ${() => 1};']) {
      const Component = evaluate(
        `const result = styled(Pressable)\`padding: 4px 8px; ${css}\`;`,
        mode
      );
      const { style } = hostProps(Component, {
        style: ({ pressed }: { pressed: boolean }) =>
          pressed && { opacity: 0.5, padding: 1 },
      });
      expect(typeof style).toBe('function');
      expect(effective(style({ pressed: true }))).toEqual(
        effective({ opacity: 0.5, padding: 1 })
      );
      expect(effective(style({ pressed: false }))).toEqual(
        effective({ opacity: 1, ...sides('padding', [4, 8]) })
      );
    }
  });

  test('attrs give defaults, and chain', () => {
    const Component = evaluate(
      `const result = styled.View
         .attrs({ testID: 'a', accessible: true })
         .attrs((p) => ({ accessibilityLabel: p.$label + p.theme.space.sm }))\`
         opacity: 1;
       \`;`,
      mode
    );
    const props = hostProps(Component, { $label: 'x', testID: 'b' });
    expect(props).toMatchObject({
      testID: 'b',
      accessible: true,
      accessibilityLabel: 'x4',
    });
    expect(effective(props.style)).toEqual({ opacity: 1 });
  });

  test('a chained attrs function sees the prop that was passed', () => {
    for (const chain of [
      'styled(View).attrs({ $size: 1 })',
      'styled(styled(View).attrs({ $size: 1 })`opacity: 1;`)',
    ]) {
      const Component = evaluate(
        `const result = ${chain}.attrs((p) => ({ testID: 's' + p.$size }))\`
           width: \${(p) => p.$size}px;
         \`;`,
        mode
      );
      expect(hostProps(Component).testID).toBe('s1');
      expect(hostProps(Component, { $size: 5 }).testID).toBe('s5');
    }
  });

  test('refs reach the host and transient props do not', () => {
    for (const css of ['opacity: 1;', 'opacity: ${(p) => p.$o};']) {
      const Component = evaluate(
        `const result = styled(View)\`${css}\`;`,
        mode
      );
      const ref = jest.fn();
      const props = hostProps(Component, { ref, $o: 1, theme: 'x', id: 'y' });
      expect(props).toMatchObject({ id: 'y', hostType: 'View' });
      expect(Object.keys(props)).not.toEqual(expect.arrayContaining(['$o']));
      expect(props.theme).toBeUndefined();
      expect(ref).toHaveBeenCalled();
    }
  });

  test('as replaces the rendered component', () => {
    const { Text } = jest.requireMock('react-native');
    const Component = evaluate(
      'const result = styled(View)`opacity: 1;`;',
      mode
    );
    expect(hostProps(Component, { as: Text }).hostType).toBe('Text');
  });

  test('a wrapped component keeps its own identity', () => {
    const AnimatedView = React.forwardRef((props: any, ref) =>
      React.createElement('AnimatedView', { ...props, ref })
    );
    const Component = evaluate(
      'const result = styled(Animated.View)`opacity: 1;`;',
      mode,
      { Animated: { View: AnimatedView } }
    );
    expect(hostProps(Component).hostType).toBe('AnimatedView');
  });

  test('css`` keeps its static styles when an interpolation needs a theme', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const result = evaluate(
      'const result = css`opacity: 1; color: ${({ theme }) => theme.colors.text};`;',
      mode
    );
    expect(effective(result)).toEqual({ opacity: 1 });
    warn.mockRestore();
  });

  test('css`` survives a named function that needs a theme', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const result = evaluate(
      `const getColor = ({ theme }) => theme.colors.text;
       const result = css\`opacity: 1; color: \${getColor};\`;`,
      mode
    );
    expect(effective(result)).toEqual({ opacity: 1 });
    warn.mockRestore();
  });

  test('static-only components render the same style reference every time', () => {
    const Component = evaluate(
      'const result = styled(View)`padding: 4px;`;',
      mode
    );
    expect(hostProps(Component).style).toBe(hostProps(Component).style);
    expect(StyleSheet.flatten(hostProps(Component).style)).toMatchObject({
      padding: 4,
    });
    expect(theme).toBeDefined();
  });
});
