/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * CSS core
 *
 * The one place that decides what a CSS declaration means in React Native.
 * The runtime parser imports it directly and babel-plugin-kstyled bundles it,
 * so a template gives the same style whether or not it was compiled. Keep this
 * file free of imports: it runs inside Babel as well as inside an app.
 */

export type Style = Record<string, any>;

/** An interpolation that is used as it is, for example `${p => p.$size}px`. */
export class Slot {
  constructor(public readonly index: number) {}
}

/** Text around one or more interpolations. Numbers are interpolation indexes. */
export class SlotText {
  constructor(public readonly parts: ReadonlyArray<string | number>) {}
}

/**
 * One step of a dynamic style, in source order.
 * `key: null` is a mixin: an interpolation that stands for whole declarations.
 */
export interface DynamicEntry {
  key: string | null;
  value: any;
}

export interface ParsedTemplate {
  static: Style;
  dynamic: DynamicEntry[];
  /** Input that was skipped or looks like a mistake. */
  warnings: string[];
}

const SLOT = /__EXPR_(\d+)__/;
const WHOLE_SLOT = /^__EXPR_(\d+)__(?:px|em|rem|pt)?$/i;
const LEADING_SLOT =
  /^__EXPR_(\d+)__(?=(?:__EXPR_\d+__)*(?:\s|$))(?!(?:__EXPR_\d+__)*\s*:)/;
const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?(px|em|rem|pt)?$/i;
const LINE_WIDTH: Record<string, number> = { thin: 1, medium: 3, thick: 5 };
const LINE_STYLE = /^(?:solid|dashed|dotted|double|groove|ridge|inset|outset)$/;
// `${undefined}%` and friends: the interpolation had no value.
const MISSING =
  /(?:^|[\s,(+-])(?:undefined|null|NaN|false)(?:%|[a-z]*)(?=$|[\s,)])/;

const SIDES = ['Top', 'Right', 'Bottom', 'Left'];
const CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'];

const suffixed = (prefix: string, names: string[], suffix = ''): string[] =>
  names.map((name) => prefix + name + suffix);

const hasSlot = (text: string): boolean => SLOT.test(text);

// ---------------------------------------------------------------------------
// Shorthand relations
// ---------------------------------------------------------------------------

/**
 * Shorthand -> the more specific properties it sets.
 *
 * React Native resolves `paddingTop` over `padding` whatever their order, but
 * in CSS the later declaration wins, so a shorthand has to clear these.
 */
const COVERS: Record<string, string[]> = {
  gap: ['rowGap', 'columnGap'],
  flex: ['flexGrow', 'flexShrink', 'flexBasis'],
  flexFlow: ['flexDirection', 'flexWrap'],
  background: ['backgroundColor'],
  inset: [
    'top',
    'right',
    'bottom',
    'left',
    'start',
    'end',
    ...suffixed('inset', [
      'Block',
      'BlockStart',
      'BlockEnd',
      'Inline',
      'InlineStart',
      'InlineEnd',
    ]),
  ],
  insetBlock: ['insetBlockStart', 'insetBlockEnd', 'top', 'bottom'],
  insetInline: [
    'insetInlineStart',
    'insetInlineEnd',
    'left',
    'right',
    'start',
    'end',
  ],
  borderWidth: suffixed('border', [...SIDES, 'Start', 'End'], 'Width'),
  borderColor: suffixed(
    'border',
    [...SIDES, 'Start', 'End', 'Block', 'BlockStart', 'BlockEnd'],
    'Color'
  ),
  borderBlockColor: suffixed(
    'border',
    ['BlockStart', 'BlockEnd', 'Top', 'Bottom'],
    'Color'
  ),
  borderRadius: suffixed(
    'border',
    [
      ...CORNERS,
      'TopStart',
      'TopEnd',
      'BottomStart',
      'BottomEnd',
      'StartStart',
      'StartEnd',
      'EndStart',
      'EndEnd',
    ],
    'Radius'
  ),
  outline: suffixed('outline', ['Width', 'Style', 'Color']),
  textShadow: suffixed('textShadow', ['Offset', 'Radius', 'Color']),
  font: [
    ...suffixed('font', ['Style', 'Variant', 'Weight', 'Size', 'Family']),
    'lineHeight',
  ],
};

/** Shorthands that hand different values to the properties they cover. */
const MIXED =
  /^(?:border(?:Top|Right|Bottom|Left|Start|End)?|outline|textShadow|font|background|flexFlow)$/;

/** Shorthands of a width, a style and a color. */
const LINE = /^(?:border(?:Top|Right|Bottom|Left|Start|End)?|outline)$/;

/** Shorthands whose single dynamic value is always written per side. */
const PER_SIDE: Record<string, string[]> = {};

for (const box of ['padding', 'margin']) {
  const inline = ['Left', 'Right', 'Start', 'End', 'InlineStart', 'InlineEnd'];
  const block = ['Top', 'Bottom', 'BlockStart', 'BlockEnd'];
  const horizontal = suffixed(box, [...inline, 'Inline']);
  const vertical = suffixed(box, [...block, 'Block']);

  COVERS[box] = [
    `${box}Horizontal`,
    `${box}Vertical`,
    ...horizontal,
    ...vertical,
  ];
  COVERS[`${box}Horizontal`] = horizontal;
  COVERS[`${box}Vertical`] = vertical;
  COVERS[`${box}Inline`] = suffixed(box, [...inline, 'Horizontal']);
  COVERS[`${box}Block`] = suffixed(box, [...block, 'Vertical']);

  PER_SIDE[box] = suffixed(box, SIDES);
  PER_SIDE[`${box}Horizontal`] = suffixed(box, ['Left', 'Right']);
  PER_SIDE[`${box}Vertical`] = suffixed(box, ['Top', 'Bottom']);
}

// React Native lets `marginTop` win over `marginBlockStart` in any order.
for (const [box, top, bottom] of [
  ['padding', 'paddingTop', 'paddingBottom'],
  ['margin', 'marginTop', 'marginBottom'],
  ['inset', 'top', 'bottom'],
]) {
  COVERS[`${box}BlockStart`] = [top];
  COVERS[`${box}BlockEnd`] = [bottom];
}

for (const side of ['', ...SIDES, 'Start', 'End']) {
  const width = `border${side}Width`;
  const color = `border${side}Color`;
  COVERS[`border${side}`] = [
    width,
    color,
    ...(side
      ? []
      : [
          'borderStyle',
          ...suffixed('border', [...SIDES, 'Start', 'End']),
          ...COVERS[width],
          ...COVERS[color],
        ]),
  ];
}

const own = (object: object, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(object, key);

const coversOf = (key: string): string[] | undefined =>
  own(COVERS, key) ? COVERS[key] : undefined;

/** Every property a declaration of `key` replaces, including itself. */
export function replacedBy(key: string): string[] {
  return [key, ...(coversOf(key) || [])];
}

const replaces = (key: string, other: string): boolean =>
  key === other || Boolean(coversOf(key)?.includes(other));

/** Every property that a dynamic value of `key` can end up setting. */
const reachedBy = (key: string): string[] =>
  key === 'textDecorationLine'
    ? [key, 'textDecorationStyle', 'textDecorationColor']
    : /^border(?:Top|Right|Bottom|Left|Start|End)$/.test(key)
      ? // React Native has one border style for all sides.
        [...replacedBy(key), 'borderStyle']
      : replacedBy(key);

/** Write declarations over `target` so that the later one wins, as in CSS. */
export function assignStyle(target: Style, style: Style): void {
  for (const key of Object.keys(style)) {
    for (const covered of coversOf(key) || []) {
      delete target[covered];
    }
    // Re-insert, so key order stays source order.
    delete target[key];
    target[key] = style[key];
  }
}

/**
 * Make `next` win over the styles below it in a style array.
 *
 * A shorthand in `next` cannot beat a longhand in `below` on its own, so the
 * longhands that would show through are repeated. Returns `next` itself when
 * nothing conflicts.
 */
export function overrideBelow(
  next: Style,
  below: Style | null | undefined,
  alsoBelow?: Style | null
): Style {
  let extra: Style | undefined;
  let priority: Record<string, number> | undefined;

  for (const key in next) {
    const covered = coversOf(key);
    if (!covered || MIXED.test(key)) {
      continue;
    }

    for (const longhand of covered) {
      if (
        own(next, longhand) ||
        !(
          (below && own(below, longhand)) ||
          (alsoBelow && own(alsoBelow, longhand))
        )
      ) {
        continue;
      }

      // `paddingHorizontal` is more specific than `padding`.
      extra ||= {};
      priority ||= {};
      if (!own(extra, longhand) || covered.length < priority[longhand]) {
        extra[longhand] =
          key === 'flex' && longhand !== 'flexGrow'
            ? longhand === 'flexShrink'
              ? 1
              : 0
            : next[key];
        priority[longhand] = covered.length;
      }
    }
  }

  return extra ? { ...next, ...extra } : next;
}

// ---------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------

function isQuoted(text: string): boolean {
  const quote = text[0];
  return (
    text.length > 1 &&
    (quote === '"' || quote === "'") &&
    text.indexOf(quote, 1) === text.length - 1
  );
}

/** `16px` -> 16, `'Inter'` -> Inter. Anything else stays text. */
export function parseScalar(text: string): any {
  const trimmed = text.trim();

  if (isQuoted(trimmed)) {
    return trimmed.slice(1, -1);
  }
  if (NUMBER.test(trimmed)) {
    // `+ 0` turns -0 into 0.
    return parseFloat(trimmed) + 0;
  }

  return trimmed;
}

/** Parse one value that may contain interpolation placeholders. */
function parseToken(text: string): any {
  const whole = WHOLE_SLOT.exec(text);
  if (whole) {
    return new Slot(Number(whole[1]));
  }
  return hasSlot(text) ? toSlotText(text) : parseScalar(text);
}

function toSlotText(text: string): SlotText {
  return new SlotText(
    text
      .split(SLOT)
      // Odd entries are the captured indexes.
      .map((part, index) => (index % 2 ? Number(part) : part))
      .filter((part) => part !== '')
  );
}

/** Split at whitespace (and optionally commas), outside quotes and parens. */
function tokenize(text: string, commas = false): string[] {
  const tokens: string[] = [];
  let current = '';
  let depth = 0;
  let quote = '';

  for (const char of text) {
    if (quote) {
      quote = char === quote ? '' : quote;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '(') {
      depth++;
    } else if (char === ')') {
      depth--;
    } else if (depth <= 0 && (/\s/.test(char) || (commas && char === ','))) {
      if (current) {
        tokens.push(current);
      }
      current = '';
      continue;
    }
    current += char;
  }

  if (current) {
    tokens.push(current);
  }
  return tokens;
}

type Expander = (value: string, key: string) => Style | undefined;

/** `a`, `a b`, `a b c` and `a b c d`, clockwise from the first name. */
function fourValues(names: string[]): Expander {
  return (value) => {
    const tokens = tokenize(value);
    if (tokens.length < 2 || tokens.length > 4 || tokens.includes('/')) {
      return undefined;
    }

    const [first, second, third = first, fourth = second] =
      tokens.map(parseToken);
    return {
      [names[0]]: first,
      [names[1]]: second,
      [names[2]]: third,
      [names[3]]: fourth,
    };
  };
}

function twoValues(names: string[]): Expander {
  return (value) => {
    const tokens = tokenize(value);
    return tokens.length === 2
      ? { [names[0]]: parseToken(tokens[0]), [names[1]]: parseToken(tokens[1]) }
      : undefined;
  };
}

/** `border`, `border-top`, `outline`: width, style and color in any order. */
const expandLine: Expander = (value, key) => {
  if (hasSlot(value)) {
    return undefined;
  }

  const isSide = key !== 'border' && key !== 'outline';
  const style: Style = { [`${key}Width`]: 1 };
  let color: any;

  if (value === 'none' || value === 'hidden') {
    return { [`${key}Width`]: 0 };
  }

  for (const token of tokenize(value)) {
    const parsed = own(LINE_WIDTH, token)
      ? LINE_WIDTH[token]
      : parseScalar(token);
    if (typeof parsed === 'number') {
      style[`${key}Width`] = parsed;
    } else if (LINE_STYLE.test(token)) {
      // React Native has one style for all sides, and it starts out solid.
      if (!isSide) {
        style[`${key}Style`] = token;
      } else if (token !== 'solid') {
        style.borderStyle = token;
      }
    } else if (color === undefined) {
      color = parsed;
      style[`${key}Color`] = parsed;
    } else {
      return undefined;
    }
  }

  return style;
};

const expandFlex: Expander = (value) => {
  const flex = (grow: any, shrink: any, basis: any): Style => ({
    // Yoga reads `flexBasis: 'auto'` as 0 while a `flex: 1` from below shows
    // through, and arrays of styles cannot remove a property.
    flex: 0,
    flexGrow: grow,
    flexShrink: shrink,
    flexBasis: basis,
  });
  const tokens = tokenize(value);

  if (tokens.length === 1) {
    return value === 'none'
      ? flex(0, 0, 'auto')
      : value === 'auto'
        ? flex(1, 1, 'auto')
        : value === 'initial'
          ? flex(0, 1, 'auto')
          : undefined;
  }

  const parsed = tokens.map(parseToken);
  if (tokens.length === 3) {
    return flex(parsed[0], parsed[1], parsed[2]);
  }
  if (tokens.length === 2 && !hasSlot(value)) {
    return /^[\d.]+$/.test(tokens[1])
      ? flex(parsed[0], parsed[1], 0)
      : flex(parsed[0], 1, parsed[1]);
  }
  return undefined;
};

const expandFlexFlow: Expander = (value) => {
  if (hasSlot(value)) {
    return undefined;
  }
  const style: Style = {};
  for (const token of tokenize(value)) {
    style[/^(?:row|column)/.test(token) ? 'flexDirection' : 'flexWrap'] = token;
  }
  return style;
};

const expandTextDecoration: Expander = (value) => {
  const tokens = tokenize(value);
  if (hasSlot(value) || tokens.length < 2) {
    return undefined;
  }

  const lines: string[] = [];
  const style: Style = {};
  for (const token of tokens) {
    if (/^(?:none|underline|overline|line-through)$/.test(token)) {
      lines.push(token);
    } else if (LINE_STYLE.test(token) || token === 'wavy') {
      style.textDecorationStyle = token;
    } else if (!style.textDecorationColor) {
      style.textDecorationColor = token;
    } else {
      return undefined;
    }
  }
  if (lines.length > 0) {
    // React Native only accepts this order: "underline line-through".
    style.textDecorationLine = lines.sort().reverse().join(' ');
  }
  return style;
};

const expandTextShadow: Expander = (value) => {
  if (hasSlot(value)) {
    return undefined;
  }
  if (value === 'none') {
    return {
      textShadowOffset: { width: 0, height: 0 },
      textShadowRadius: 0,
      textShadowColor: 'transparent',
    };
  }

  const lengths: number[] = [];
  const colors: string[] = [];
  for (const token of tokenize(value)) {
    const parsed = parseScalar(token);
    (typeof parsed === 'number' ? lengths : (colors as any[])).push(parsed);
  }
  if (lengths.length < 2 || lengths.length > 3 || colors.length > 1) {
    return undefined;
  }

  return {
    textShadowOffset: { width: lengths[0], height: lengths[1] },
    textShadowRadius: lengths[2] || 0,
    ...(colors.length ? { textShadowColor: colors[0] } : {}),
  };
};

const expandFont: Expander = (value) => {
  if (hasSlot(value)) {
    return undefined;
  }

  const match =
    /^((?:(?:normal|italic|oblique|bold|small-caps|[1-9]00)\s+)*)([\d.]+(?:px|em|rem|pt)?)(?:\s*\/\s*([\d.]+(?:px|em|rem|pt)?))?\s+(.+)$/i.exec(
      value
    );
  if (!match) {
    return undefined;
  }

  const fontSize = parseScalar(match[2]);
  // As in CSS, what the shorthand leaves out goes back to normal.
  const style: Style = {
    fontStyle: 'normal',
    fontWeight: 'normal',
    fontSize,
    fontFamily: parseText(match[4]),
  };
  for (const token of tokenize(match[1])) {
    if (/^(?:bold|\d+)$/.test(token)) {
      style.fontWeight = token;
    } else if (token === 'small-caps') {
      style.fontVariant = [token];
    } else if (token !== 'normal') {
      style.fontStyle = 'italic';
    }
  }
  if (match[3]) {
    const lineHeight = parseScalar(match[3]);
    // A bare number is a multiple of the font size here.
    style.lineHeight = /[a-z]$/i.test(match[3])
      ? lineHeight
      : lineHeight * fontSize;
  }
  return style;
};

const expandBackground: Expander = (value) =>
  hasSlot(value) || tokenize(value).length > 1 || /gradient\(|url\(/.test(value)
    ? undefined
    : { backgroundColor: value === 'none' ? 'transparent' : value };

const expandOffset: Expander = (value, key) => {
  const tokens = tokenize(value, true);
  return tokens.length === 2
    ? {
        [key]: { width: parseToken(tokens[0]), height: parseToken(tokens[1]) },
      }
    : undefined;
};

const expandFontVariant: Expander = (value, key) => {
  const tokens = tokenize(value);
  if (WHOLE_SLOT.test(value)) {
    return undefined;
  }
  return { [key]: value === 'normal' ? [] : tokens.map(parseToken) };
};

/** Unquote, but never turn the text into a number. */
function parseText(text: string): any {
  return hasSlot(text)
    ? parseToken(text)
    : isQuoted(text)
      ? text.slice(1, -1)
      : text;
}

const expandText: Expander = (value, key) => ({ [key]: parseText(value) });

const expandBoolean: Expander = (value, key) =>
  value === 'true' || value === 'false'
    ? { [key]: value === 'true' }
    : undefined;

const expandAspectRatio: Expander = (value, key) => {
  const match = /^([\d.]+)\s*\/\s*([\d.]+)$/.exec(value);
  return match ? { [key]: Number(match[1]) / Number(match[2]) } : undefined;
};

const parseAngle = (text: string): any =>
  // React Native rejects an angle without a unit.
  /^[+-]?0(?:\.0*)?$/.test(text)
    ? '0deg'
    : hasSlot(text)
      ? parseToken(text)
      : text;

const expandTransform: Expander = (value, key) => {
  if (value === 'none') {
    return { [key]: [] };
  }

  const transforms: Style[] = [];
  const pattern = /([a-zA-Z]\w*)\(([^()]*)\)/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(value)) !== null) {
    if (value.slice(cursor, match.index).trim()) {
      return undefined;
    }
    cursor = pattern.lastIndex;

    const name = match[1];
    const args = tokenize(match[2], true);
    const isAngle = /^(?:rotate|skew)/.test(name);
    const values = args.map(isAngle ? parseAngle : parseToken);

    if (
      /^(?:rotate[XYZ]?|skew[XY]|scale[XY]|translate[XY]|perspective)$/.test(
        name
      )
    ) {
      if (values.length !== 1) {
        return undefined;
      }
      transforms.push({ [name]: values[0] });
    } else if (/^(?:translate|scale|skew)$/.test(name)) {
      if (values.length < 1 || values.length > 2) {
        return undefined;
      }
      if (name === 'scale' && values.length === 1) {
        transforms.push({ scale: values[0] });
      } else {
        transforms.push({ [`${name}X`]: values[0] });
        if (values.length === 2) {
          transforms.push({ [`${name}Y`]: values[1] });
        }
      }
    } else if (/^matrix(?:3d)?$/.test(name)) {
      if (values.length === 6) {
        const [a, b, c, d, x, y] = values;
        transforms.push({
          matrix: [a, b, 0, 0, c, d, 0, 0, 0, 0, 1, 0, x, y, 0, 1],
        });
      } else if (values.length === 9 || values.length === 16) {
        transforms.push({ matrix: values });
      } else {
        return undefined;
      }
    } else {
      return undefined;
    }
  }

  return value.slice(cursor).trim() || transforms.length === 0
    ? undefined
    : { [key]: transforms };
};

const EXPANDERS: Record<string, Expander> = {
  padding: fourValues(suffixed('padding', SIDES)),
  margin: fourValues(suffixed('margin', SIDES)),
  inset: fourValues(['top', 'right', 'bottom', 'left']),
  borderWidth: fourValues(suffixed('border', SIDES, 'Width')),
  borderColor: fourValues(suffixed('border', SIDES, 'Color')),
  borderRadius: fourValues(suffixed('border', CORNERS, 'Radius')),
  gap: twoValues(['rowGap', 'columnGap']),
  outline: expandLine,
  flex: expandFlex,
  flexFlow: expandFlexFlow,
  textDecorationLine: expandTextDecoration,
  textShadow: expandTextShadow,
  font: expandFont,
  background: expandBackground,
  shadowOffset: expandOffset,
  textShadowOffset: expandOffset,
  fontVariant: expandFontVariant,
  fontFamily: expandText,
  fontWeight: expandText,
  includeFontPadding: expandBoolean,
  aspectRatio: expandAspectRatio,
  transform: expandTransform,
};

for (const side of ['', ...SIDES, 'Start', 'End']) {
  EXPANDERS[`border${side}`] = expandLine;
}
for (const box of ['padding', 'margin', 'inset']) {
  for (const axis of ['Block', 'Inline']) {
    EXPANDERS[box + axis] = twoValues(suffixed(box + axis, ['Start', 'End']));
  }
  if (box !== 'inset') {
    EXPANDERS[`${box}Vertical`] = twoValues(PER_SIDE[`${box}Vertical`]);
    EXPANDERS[`${box}Horizontal`] = twoValues(PER_SIDE[`${box}Horizontal`]);
  }
}

/** True when a dynamic value of `key` can turn into other properties. */
export function isShorthand(key: string): boolean {
  return own(COVERS, key) || key === 'textDecorationLine';
}

/** Turn one property and its CSS text into React Native properties. */
export function parseDeclaration(key: string, value: string): Style {
  const expander = own(EXPANDERS, key) ? EXPANDERS[key] : undefined;
  return expander?.(value, key) || { [key]: parseToken(value) };
}

/** `background-color` -> backgroundColor. camelCase names pass through. */
export function toStyleProperty(name: string): string {
  const property = name.includes('-')
    ? name
        .toLowerCase()
        .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
    : name;
  return property === 'textDecoration' ? 'textDecorationLine' : property;
}

// ---------------------------------------------------------------------------
// Dynamic values, once they are known
// ---------------------------------------------------------------------------

/** Normalize a resolved value that belongs to no particular property. */
export function normalizeValue(value: any, props?: any): any {
  if (typeof value === 'string') {
    return parseScalar(value);
  }
  if (typeof value === 'function') {
    return normalizeValue(value(props || {}), props);
  }

  if (Array.isArray(value)) {
    let normalized: any[] | undefined;
    value.forEach((item, index) => {
      const next = normalizeValue(item, props);
      if (next !== item) {
        normalized ||= [...value];
        normalized[index] = next;
      }
    });
    return normalized || value;
  }

  if (value && typeof value === 'object') {
    const prototype = Object.getPrototypeOf(value);
    if (prototype === Object.prototype || prototype === null) {
      let normalized: Style | undefined;
      for (const key of Object.keys(value)) {
        const next = normalizeValue(value[key], props);
        if (next !== value[key]) {
          normalized ||= { ...value } as Style;
          normalized[key] = next;
        }
      }
      return normalized || value;
    }
  }

  return value;
}

interface Resolved {
  style?: Style;
  value?: any;
}

const resolvedStrings = new Map<string, Map<string, Resolved>>();
const RESOLVED_LIMIT = 100;

/**
 * Normalize one dynamic declaration. Returns a style object when the value
 * belongs to other properties, and the plain value otherwise.
 */
function resolveDeclaration(key: string, input: any, props: any): Resolved {
  let value = input;
  while (typeof value === 'function') {
    value = value(props || {});
  }

  // Renders repeat the same few strings, and only strings need parsing.
  if (typeof value === 'string') {
    let cache = resolvedStrings.get(key);
    if (!cache) {
      resolvedStrings.set(key, (cache = new Map()));
    }
    let resolved = cache.get(value);
    if (!resolved) {
      if (cache.size >= RESOLVED_LIMIT) {
        cache.clear();
      }
      cache.set(value, (resolved = resolveValue(key, value, props)));
    }
    return resolved;
  }
  return resolveValue(key, value, props);
}

function resolveValue(key: string, input: any, props: any): Resolved {
  let value = input;

  if (typeof value === 'string') {
    const text = value.trim();
    if (
      text === '' ||
      (key !== 'fontFamily' &&
        key !== 'includeFontPadding' &&
        MISSING.test(text))
    ) {
      value = undefined;
    } else if (own(EXPANDERS, key)) {
      // `${'50%'}%` keeps working like `${'16px'}px`.
      const style = parseDeclaration(key, text.replace(/%%$/, '%'));
      if (Object.keys(style).length !== 1 || !own(style, key)) {
        return { style };
      }
      value = style[key];
    } else {
      value = parseScalar(text.replace(/%%$/, '%'));
    }
  } else if (value === false && key !== 'includeFontPadding') {
    // `${p => p.$active && 'red'}`
    value = undefined;
  } else if (key === 'fontWeight') {
    value = typeof value === 'number' ? String(value) : value;
  } else if (typeof value === 'number' && LINE.test(key)) {
    // `border: ${0}` means the same as `border: 0`.
    return resolveValue(key, String(value), props);
  } else if (key === 'background' && value && typeof value === 'object') {
    // A PlatformColor. React Native has no `background` property.
    return { style: { backgroundColor: value } };
  } else {
    value = normalizeValue(value, props);
  }

  if (own(PER_SIDE, key)) {
    const style: Style = {};
    for (const side of PER_SIDE[key]) {
      style[side] = value;
    }
    return { style };
  }

  return { value };
}

/** Normalize one dynamic declaration to React Native properties. */
export function normalizeDeclaration(
  key: string,
  value: any,
  props?: any
): Style {
  const resolved = resolveDeclaration(key, value, props);
  return resolved.style ? { ...resolved.style } : { [key]: resolved.value };
}

/** Normalize one dynamic value whose property does not expand. */
export function normalizeProperty(key: string, value: any, props?: any): any {
  const resolved = resolveDeclaration(key, value, props);
  return resolved.style ? resolved.style[key] : resolved.value;
}

/** Whether `key` is a shorthand for another property of the same style. */
const coversPart = (source: Style, key: string): boolean =>
  Boolean(coversOf(key)?.some((covered) => own(source, covered)));

/** Normalize a dynamic style object. Returns the input when nothing changes. */
export function normalizeStyles(source: Style, props?: any): Style {
  let result: Style | undefined;

  for (const key of Object.keys(source)) {
    const input = source[key];
    if (
      !result &&
      typeof input === 'number' &&
      key !== 'fontWeight' &&
      !own(PER_SIDE, key) &&
      !LINE.test(key) &&
      !coversPart(source, key)
    ) {
      continue;
    }
    const { style, value } = resolveDeclaration(key, input, props);

    if (!result) {
      if (!style && value === input && !coversPart(source, key)) {
        continue;
      }
      result = {};
      for (const previous of Object.keys(source)) {
        if (previous === key) {
          break;
        }
        result[previous] = source[previous];
      }
    }
    assignStyle(result, style || { [key]: value });
  }

  return result || source;
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

/** Join template strings, leaving a placeholder for every interpolation. */
export function joinTemplate(strings: ReadonlyArray<string>): string {
  return strings.reduce(
    (css, part, index) => `${css}__EXPR_${index - 1}__${part}`
  );
}

/**
 * Split CSS text into declarations. Comments and nested blocks are removed;
 * semicolons inside quotes and parentheses do not end a declaration.
 */
function splitDeclarations(css: string, warnings: string[]): string[] {
  const declarations: string[] = [];
  let current = '';
  let depth = 0;
  let quote = '';

  const push = () => {
    if (current.trim()) {
      declarations.push(current.trim());
    }
    current = '';
  };

  for (let i = 0; i < css.length; i++) {
    const char = css[i];

    if (quote) {
      // A string cannot span lines, so a stray apostrophe costs one line.
      quote = char === quote || char === '\n' ? '' : quote;
      current += char;
    } else if (char === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end === -1 ? css.length : end + 1;
      current += ' ';
    } else if (
      char === '/' &&
      css[i + 1] === '/' &&
      depth === 0 &&
      css[i - 1] !== ':'
    ) {
      const end = css.indexOf('\n', i);
      i = end === -1 ? css.length : end;
      current += '\n';
    } else if (char === '{' && depth === 0) {
      let level = 1;
      while (level > 0 && ++i < css.length) {
        level += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0;
      }
      warnings.push(
        `nested block "${describe(current)} { ... }" is not supported`
      );
      // Keep a mixin on the lines above the block.
      current = /^\s*(?:__EXPR_\d+__[ \t]*\n\s*)+/.exec(current)?.[0] || '';
      push();
    } else if (char === ';' && depth === 0) {
      push();
    } else {
      if (char === '"' || char === "'") {
        quote = char;
      } else if (char === '(') {
        depth++;
      } else if (char === ')' && depth > 0) {
        depth--;
      }
      current += char;
    }
  }

  push();
  return declarations;
}

const describe = (text: string): string =>
  text
    .trim()
    .replace(/__EXPR_\d+__/g, '${...}')
    .replace(/\s+/g, ' ')
    .slice(0, 60);

/** Parse a template whose interpolations are `__EXPR_n__` placeholders. */
export function parseTemplate(css: string): ParsedTemplate {
  const warnings: string[] = [];
  const staticStyle: Style = {};
  let dynamic: DynamicEntry[] = [];

  const addStatic = (key: string, value: any) => {
    // Later declarations win, so dynamic ones this replaces are gone.
    dynamic = dynamic.filter(
      (entry) => entry.key === null || !replaces(key, entry.key)
    );
    // The dynamic style is applied on top of the static one. A declaration
    // that shares a property with an earlier dynamic one, such as
    // `border-width` after `border-top`, has to move there to stay on top.
    const replaced = replacedBy(key);
    if (
      dynamic.some(
        (entry) =>
          entry.key === null ||
          reachedBy(entry.key).some((reached) => replaced.includes(reached))
      )
    ) {
      dynamic.push({ key, value });
    } else {
      assignStyle(staticStyle, { [key]: value });
    }
  };

  const addDynamic = (key: string, value: any) => {
    dynamic = dynamic.filter(
      (entry) => entry.key === null || !replaces(key, entry.key)
    );
    for (const covered of coversOf(key) || []) {
      delete staticStyle[covered];
    }
    dynamic.push({ key, value });
  };

  for (let declaration of splitDeclarations(css, warnings)) {
    // `${mixin}` in the place of a declaration, with or without a semicolon.
    let mixin: RegExpExecArray | null;
    while ((mixin = LEADING_SLOT.exec(declaration)) !== null) {
      dynamic.push({ key: null, value: new Slot(Number(mixin[1])) });
      declaration = declaration.slice(mixin[0].length).trim();
    }
    if (!declaration) {
      continue;
    }

    const colon = declaration.indexOf(':');
    const name = declaration.slice(0, colon).trim();
    const value = declaration
      .slice(colon + 1)
      .replace(/\s*!important\s*$/i, '')
      .trim();

    if (colon === -1 || !name || !value) {
      warnings.push(`"${describe(declaration)}" is not a declaration`);
      continue;
    }
    if (/\n\s*[a-zA-Z-]+\s*:/.test(value)) {
      warnings.push(
        `"${describe(declaration)}" looks like it is missing a semicolon`
      );
    }

    if (hasSlot(name)) {
      // `margin-${side}: 4px`: only known once the interpolation is.
      dynamic.push({ key: null, value: toSlotText(declaration) });
      continue;
    }

    const style = parseDeclaration(
      toStyleProperty(name),
      value.replace(/\s*\n\s*/g, ' ')
    );
    for (const key of Object.keys(style)) {
      (containsSlot(style[key]) ? addDynamic : addStatic)(key, style[key]);
    }
  }

  return { static: staticStyle, dynamic, warnings };
}

function containsSlot(value: any): boolean {
  if (value instanceof Slot || value instanceof SlotText) {
    return true;
  }
  return Boolean(
    value &&
    typeof value === 'object' &&
    Object.keys(value).some((key) => containsSlot(value[key]))
  );
}
