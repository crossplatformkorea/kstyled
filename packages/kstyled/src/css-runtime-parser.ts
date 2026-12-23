/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Runtime CSS parser
 *
 * Used when a template reaches the app without being compiled. It evaluates
 * the same parsed template that babel-plugin-kstyled turns into code.
 */
import { StyleSheet } from 'react-native';
import {
  Slot,
  SlotText,
  assignStyle,
  joinTemplate,
  normalizeDeclaration,
  normalizeStyles,
  parseTemplate,
  type DynamicEntry,
  type Style,
} from './css-core';

type DynamicGetter = (props: any) => Style;

const mixinCache = new Map<string, Style>();
const MIXIN_CACHE_LIMIT = 200;

/** @internal Resolve an interpolation that stands for whole declarations. */
export function resolveMixin(input: any, props: any): Style {
  let value = input;
  while (typeof value === 'function') {
    value = value(props);
  }

  if (typeof value === 'string') {
    let style = mixinCache.get(value);
    if (!style) {
      style = normalizeStyles(parseTemplate(value).static);
      if (mixinCache.size >= MIXIN_CACHE_LIMIT) {
        mixinCache.clear();
      }
      mixinCache.set(value, style);
    }
    return style;
  }

  // Style objects, registered styles and the arrays css`` returns.
  return value && (typeof value === 'object' || typeof value === 'number')
    ? normalizeStyles(StyleSheet.flatten(value) || {}, props)
    : {};
}

/**
 * Stands for a shorthand that was expanded, so that `composeStyles` still
 * clears everything the shorthand replaces: `font` also resets `lineHeight`.
 */
const EXPANDED = Object.freeze({});

/** @internal Normalize a declaration that `composeStyles` gets as a part. */
export function normalizePart(property: string, value: any): Style {
  const style = normalizeDeclaration(property, value);
  return property in style ? style : { [property]: EXPANDED, ...style };
}

/** @internal Join parts of a dynamic style, so that later ones win. */
export function composeStyles(parts: Style[]): Style {
  const result: Style = {};
  for (const part of parts) {
    assignStyle(result, part);
    for (const key of Object.keys(part)) {
      if (part[key] === EXPANDED) {
        delete result[key];
      }
    }
  }
  return result;
}

function evaluate(value: any, expressions: any[], props: any): any {
  if (value instanceof Slot) {
    const expression = expressions[value.index];
    return typeof expression === 'function' ? expression(props) : expression;
  }
  if (value instanceof SlotText) {
    return value.parts
      .map((part) =>
        typeof part === 'number'
          ? String(evaluate(new Slot(part), expressions, props))
          : part
      )
      .join('');
  }
  if (Array.isArray(value)) {
    return value.map((item) => evaluate(item, expressions, props));
  }
  if (value && typeof value === 'object') {
    const result: Style = {};
    for (const key of Object.keys(value)) {
      result[key] = evaluate(value[key], expressions, props);
    }
    return result;
  }
  return value;
}

function createDynamicGetter(
  entries: DynamicEntry[],
  expressions: any[]
): DynamicGetter {
  return (props) => {
    const result: Style = {};
    for (const { key, value } of entries) {
      const resolved = evaluate(value, expressions, props);
      assignStyle(
        result,
        key === null ? resolveMixin(resolved, props) : { [key]: resolved }
      );
    }
    return result;
  };
}

/**
 * Parse a CSS template to React Native styles. Values returned by
 * `dynamicGetter` are raw: callers normalize the whole patch at once.
 */
export function parseCSS(
  strings: ReadonlyArray<string>,
  expressions: any[]
): {
  staticStyles: Style;
  dynamicGetter: DynamicGetter | null;
} {
  const parsed = parseTemplate(joinTemplate(strings));

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    for (const warning of parsed.warnings) {
      console.warn(`[kstyled] Check your CSS: ${warning}.`);
    }
  }

  return {
    staticStyles: parsed.static,
    dynamicGetter:
      parsed.dynamic.length > 0
        ? createDynamicGetter(parsed.dynamic, expressions)
        : null,
  };
}
