/**
 * Random templates against a small independent model of the CSS cascade: every
 * declaration is written out per side, in source order, and the last one wins.
 * The model shares no code with css-core.ts.
 */
import React from 'react';
import { StyleSheet } from 'react-native';
import { MODES, effective, evaluate, hostProps } from './harness';

/** Deterministic, so that a failure can be repeated from its seed. */
function createRandom(seed: number) {
  let state = seed;
  return (max: number) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return Math.floor((state / 2147483648) * max);
  };
}

const BOX = ['Top', 'Right', 'Bottom', 'Left'];
const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'];
const names = (prefix: string, parts: string[], suffix = '') =>
  parts.map((part) => prefix + part + suffix);

/** Property -> the sides it sets. */
const PROPERTIES: Record<string, string[]> = {
  padding: names('padding', BOX),
  paddingHorizontal: ['paddingLeft', 'paddingRight'],
  paddingVertical: ['paddingTop', 'paddingBottom'],
  paddingTop: ['paddingTop'],
  paddingLeft: ['paddingLeft'],
  margin: names('margin', BOX),
  marginHorizontal: ['marginLeft', 'marginRight'],
  marginBottom: ['marginBottom'],
  borderWidth: names('border', BOX, 'Width'),
  borderTopWidth: ['borderTopWidth'],
  borderRadius: names('border', CORNERS, 'Radius'),
  borderTopLeftRadius: ['borderTopLeftRadius'],
  borderBottomRightRadius: ['borderBottomRightRadius'],
  gap: ['rowGap', 'columnGap'],
  rowGap: ['rowGap'],
  inset: ['top', 'right', 'bottom', 'left'],
  top: ['top'],
  opacity: ['opacity'],
};
const FOUR = ['padding', 'margin', 'borderWidth', 'borderRadius'];
const KEYS = Object.keys(PROPERTIES);
const kebab = (name: string) =>
  name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

type Model = Record<string, number>;

function createSource(random: (max: number) => number) {
  const pick = <T,>(items: T[]): T => items[random(items.length)];

  /** One declaration as [css, model update]. */
  const declaration = (allowProps: boolean): [string, Model] => {
    const key = pick(KEYS);
    const value = 1 + random(40);
    const all = Object.fromEntries(
      PROPERTIES[key].map((side) => [side, value])
    );
    const css = kebab(key);
    const wrap = (text: string) => (allowProps ? `() => ${text}` : text);

    switch (random(7)) {
      case 0:
        return [`${css}: \${${wrap(String(value))}}px;`, all];
      case 1:
        return [`${css}: \${${wrap(`'${value}px'`)}};`, all];
      case 2:
        return [`\${${wrap(`({ ${key}: ${value} })`)}};`, all];
      case 3:
        return [`\${${wrap(`'${css}: ${value}px;'`)}};`, all];
      case 4:
        if (FOUR.includes(key)) {
          const other = 1 + random(40);
          const [a, b, c, d] = PROPERTIES[key];
          const model = { [a]: value, [b]: other, [c]: value, [d]: other };
          return random(2)
            ? [`${css}: ${value}px ${other}px;`, model]
            : [`${css}: \${${wrap(`'${value}px ${other}px'`)}};`, model];
        }
        return [`${css}: ${value}px;`, all];
      default:
        return [`${css}: ${value}px;`, all];
    }
  };

  const template = (allowProps: boolean, max = 5): [string, Model] => {
    const model: Model = {};
    let css = '';
    for (let left = 1 + random(max); left > 0; left--) {
      const [text, update] = declaration(allowProps);
      css += `\n  ${text}`;
      Object.assign(model, update);
    }
    return [css, model];
  };

  /** Inline style object with one property, as in style={{ padding: 4 }}. */
  const inline = (): [Record<string, number>, Model] => {
    const key = pick(KEYS);
    const value = 1 + random(40);
    return [
      { [key]: value },
      Object.fromEntries(PROPERTIES[key].map((side) => [side, value])),
    ];
  };

  return { template, inline, random };
}

const RUNS = Number((globalThis as any).CASCADE_RUNS || 150);

describe.each(MODES)('%s cascade', (mode) => {
  const failures = (
    check: (seed: number) => { source: string; got: unknown; want: Model }
  ) => {
    const failed: unknown[] = [];
    for (let seed = 1; seed <= RUNS; seed++) {
      const { source, got, want } = check(seed);
      if (
        JSON.stringify(Object.entries(got as object).sort()) !==
        JSON.stringify(Object.entries(want).sort())
      ) {
        failed.push({ seed, source, got, want });
      }
    }
    return { count: failed.length, first: failed.slice(0, 3) };
  };

  beforeAll(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('css``', () => {
    expect(
      failures((seed) => {
        const [source, want] = createSource(createRandom(seed)).template(false);
        const style = evaluate(`const result = css\`${source}\`;`, mode);
        return { source, got: effective(style), want };
      })
    ).toEqual({ count: 0, first: [] });
  });

  it('styled', () => {
    expect(
      failures((seed) => {
        const [source, want] = createSource(createRandom(seed)).template(true);
        const Component = evaluate(
          `const result = styled(View)\`${source}\`;`,
          mode
        );
        return { source, got: effective(hostProps(Component).style), want };
      })
    ).toEqual({ count: 0, first: [] });
  });

  it('styled, extended, with attrs and a style prop', () => {
    expect(
      failures((seed) => {
        const make = createSource(createRandom(seed));
        const [base, baseModel] = make.template(true, 3);
        const [child, childModel] = make.template(true, 3);
        const [attrs, attrsModel] = make.inline();
        const [style, styleModel] = make.inline();
        const withAttrs = make.random(2) === 1;
        const withStyle = make.random(2) === 1;
        const Component = evaluate(
          `const Base = styled(View)\`${base}\`;
           const result = styled(Base)${
             withAttrs ? `.attrs({ style: ${JSON.stringify(attrs)} })` : ''
           }\`${child}\`;`,
          mode
        );
        return {
          source: `${base}\n--- child${child}\n--- attrs ${
            withAttrs ? JSON.stringify(attrs) : '-'
          } style ${withStyle ? JSON.stringify(style) : '-'}`,
          got: effective(
            hostProps(Component, withStyle ? { style } : {}).style
          ),
          want: {
            ...baseModel,
            ...childModel,
            ...(withAttrs ? attrsModel : {}),
            ...(withStyle ? styleModel : {}),
          },
        };
      })
    ).toEqual({ count: 0, first: [] });
  });
});

it('compares flattened styles', () => {
  expect(React.isValidElement(null)).toBe(false);
  expect(effective(StyleSheet.create({ a: { padding: 1 } }).a)).toEqual({
    paddingTop: 1,
    paddingRight: 1,
    paddingBottom: 1,
    paddingLeft: 1,
  });
});
