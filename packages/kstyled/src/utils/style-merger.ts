import type {
  StyleMetadata,
  StyleArray,
  StyleValue,
  StyleObject,
  PropsWithTheme,
  DynamicPatchFunction,
} from '../types/styled-types';
import type { CompiledStyles } from '../types';
import {
  assignStyle,
  normalizeDeclaration,
  normalizeStyles,
  overrideBelow,
  replacedBy,
  type Style,
} from '../css-core';

type StyleValueLike = StyleValue | ReadonlyArray<StyleValueLike>;

/**
 * Expand shorthand padding/margin properties to longhand
 * This is necessary because base styles use longhand properties (paddingTop, paddingRight, etc.)
 * and React Native gives longhand higher priority than shorthand (paddingHorizontal/paddingVertical)
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function expandShorthandProperties(styleObj: any): any {
  if (!styleObj || typeof styleObj !== 'object') {
    return styleObj;
  }

  let hasShorthand = false;
  for (const key in styleObj) {
    if (
      key === 'padding' ||
      key === 'margin' ||
      key === 'paddingHorizontal' ||
      key === 'paddingVertical' ||
      key === 'marginHorizontal' ||
      key === 'marginVertical'
    ) {
      hasShorthand = true;
      break;
    }
  }

  if (!hasShorthand) {
    return styleObj;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result: any = {};

  for (const key in styleObj) {
    if (Object.prototype.hasOwnProperty.call(styleObj, key)) {
      const value = styleObj[key];

      // Expand padding shorthand to all four sides
      if (key === 'padding') {
        Object.assign(result, normalizeDeclaration(key, value));
      }
      // Expand margin shorthand to all four sides
      else if (key === 'margin') {
        Object.assign(result, normalizeDeclaration(key, value));
      }
      // Expand paddingHorizontal to paddingLeft + paddingRight
      else if (key === 'paddingHorizontal') {
        result.paddingLeft = value;
        result.paddingRight = value;
      }
      // Expand paddingVertical to paddingTop + paddingBottom
      else if (key === 'paddingVertical') {
        result.paddingTop = value;
        result.paddingBottom = value;
      }
      // Expand marginHorizontal to marginLeft + marginRight
      else if (key === 'marginHorizontal') {
        result.marginLeft = value;
        result.marginRight = value;
      }
      // Expand marginVertical to marginTop + marginBottom
      else if (key === 'marginVertical') {
        result.marginTop = value;
        result.marginBottom = value;
      }
      // Keep all other properties as-is
      else {
        result[key] = value;
      }
    }
  }

  return result;
}

/**
 * Build style array with correct priority order:
 * 1. Compiled static styles (lowest priority)
 * 2. Dynamic patch styles
 * 3. The style from attrs
 * 4. External styles (highest priority)
 *
 * `flatStyle` is the static part as one object. A shorthand further up the
 * list, such as `borderRadius`, needs it to replace corners set below.
 */
export function buildStyleArray(
  compiledStyles: CompiledStyles | undefined,
  styleKeys: string[] | undefined,
  dynamicPatch: StyleObject | null,
  externalStyle: StyleValue,
  flatStyle?: Style,
  attrsStyle?: StyleValue
): StyleArray {
  const styles: StyleArray = [];

  // Add compiled static styles first (pre-created by StyleSheet.create)
  if (compiledStyles && styleKeys) {
    for (let i = 0; i < styleKeys.length; i++) {
      styles.push(compiledStyles[styleKeys[i]]);
    }
  }

  // Add dynamic patch
  if (dynamicPatch) {
    styles.push(
      flatStyle
        ? (overrideBelow(dynamicPatch as Style, flatStyle) as StyleObject)
        : dynamicPatch
    );
  }

  // Add external styles last (highest priority)
  // IMPORTANT: Expand shorthand properties to match base style specificity
  const pushExternalStyle = (
    styleValue: StyleValueLike,
    below?: Style,
    collect?: Style
  ): void => {
    if (!styleValue) {
      return;
    }

    if (Array.isArray(styleValue)) {
      for (const nestedStyle of styleValue) {
        pushExternalStyle(nestedStyle, below, collect);
      }
      return;
    }

    // Expand shorthand properties for proper override
    let expanded = expandShorthandProperties(styleValue);
    if (typeof expanded === 'object') {
      expanded = overrideBelow(
        expanded,
        flatStyle,
        dynamicPatch as Style | null
      );
      expanded = below ? overrideBelow(expanded, below) : expanded;
      if (collect) {
        Object.assign(collect, expanded);
      }
    }
    styles.push(expanded);
  };

  let flatAttrsStyle: Style | undefined;
  if (attrsStyle) {
    flatAttrsStyle = {};
    pushExternalStyle(attrsStyle, undefined, flatAttrsStyle);
  }
  pushExternalStyle(externalStyle, flatAttrsStyle);

  return styles;
}

/**
 * Merge dynamic patches from parent and child components
 * Child patches override parent patches for the same properties
 * Also normalizes string values with units (e.g., '16px' -> 16)
 */
export function mergeDynamicPatches(
  baseMetadata: StyleMetadata,
  getDynamicPatch: DynamicPatchFunction | undefined,
  mergedProps: PropsWithTheme
): StyleObject | null {
  const basePatch = baseMetadata.getDynamicPatch?.(mergedProps);
  const childPatch = getDynamicPatch?.(mergedProps);

  if (!basePatch && !childPatch) {
    return null;
  }

  const base = basePatch && normalizeStyles(basePatch as Style, mergedProps);
  const child = childPatch && normalizeStyles(childPatch as Style, mergedProps);

  if (!base || !child) {
    return (base || child) as StyleObject;
  }

  const merged = { ...base };
  assignStyle(merged, child);
  return merged as StyleObject;
}

/**
 * Create combined getDynamicPatch function for metadata inheritance
 */
export function createCombinedDynamicPatch(
  baseMetadata: StyleMetadata,
  getDynamicPatch: DynamicPatchFunction | undefined
): DynamicPatchFunction | undefined {
  if (!baseMetadata.getDynamicPatch) {
    return getDynamicPatch;
  }

  if (!getDynamicPatch) {
    return baseMetadata.getDynamicPatch;
  }

  return (props: PropsWithTheme) =>
    mergeDynamicPatches(baseMetadata, getDynamicPatch, props);
}

/**
 * Let a child's static styles win over its parent's dynamic ones.
 *
 * Dynamic patches are applied after every static style, so the parent's
 * dynamic values for properties the child sets have to be left out.
 */
export function withoutOverridden(
  getDynamicPatch: DynamicPatchFunction | undefined,
  childStyle: Style
): DynamicPatchFunction | undefined {
  if (!getDynamicPatch) {
    return undefined;
  }

  const childKeys = Object.keys(childStyle);
  /** Property of the parent -> properties of the child it would reach. */
  const childParts: Record<string, string[]> = {};
  const overridden = new Set<string>();
  for (const key of childKeys) {
    for (const replaced of replacedBy(key)) {
      overridden.add(replaced);
    }
  }
  if (overridden.size === 0) {
    return getDynamicPatch;
  }

  return (props: PropsWithTheme) => {
    const patch = getDynamicPatch(props);
    if (!patch) {
      return patch;
    }

    // Normalized first, so that `padding` is compared side by side.
    const normalized = normalizeStyles(patch as Style, props);
    const visible: Style = {};
    for (const key of Object.keys(normalized)) {
      if (!overridden.has(key)) {
        visible[key] = normalized[key];
      }
    }
    // A shorthand that stays, such as `gap`, must not reach the `row-gap` of
    // the child.
    for (const key of Object.keys(visible)) {
      childParts[key] ||= childKeys.filter((childKey) =>
        replacedBy(key).includes(childKey)
      );
      for (const part of childParts[key]) {
        visible[part] = childStyle[part];
      }
    }
    return visible as StyleObject;
  };
}
