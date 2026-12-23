/* eslint-disable @typescript-eslint/no-explicit-any */
import { StyleSheet } from 'react-native';
import type { CompiledStyles } from './types';
import type { StyleObject, StyleValue } from './types/styled-types';
import {
  assignStyle,
  normalizeDeclaration,
  normalizeProperty,
  normalizeStyles,
  overrideBelow,
  type Style,
} from './css-core';
import {
  composeStyles,
  normalizePart,
  parseCSS,
  resolveMixin,
} from './css-runtime-parser';

let didWarnAboutRuntimeFallback = false;

/**
 * css`` runs before any component renders, so an interpolation that reads
 * props or a theme has nothing to read. Keep the rest of the style.
 */
function warnAboutDynamicFailure(error: unknown): void {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.warn(
      '[kstyled] css`` skipped its dynamic styles because an interpolation failed. ' +
        'css`` does not receive props or a theme; use styled, or read them before the template.',
      error
    );
  }
}

/**
 * The compiler cannot always tell that an interpolation is a function, for
 * example when it is imported, so one that fails must not take the app down.
 */
function orSkip<Result>(normalize: () => Result, skipped: Result): Result {
  try {
    return normalize();
  } catch (error) {
    warnAboutDynamicFailure(error);
    return skipped;
  }
}

/**
 * Metadata injected by Babel plugin for css`` helper
 */
interface CssMetadata {
  compiledStyles?: CompiledStyles;
  styleKeys?: string[];
  getDynamicPatch?: (props: any) => any;
  debug?: boolean;
  // Internal cache for dynamic patch memoization
  _cachedDynamic?: {
    patch: any;
    hash: string;
  };
}

/**
 * Factory interface for css`` helper
 */
interface CssFactory {
  /**
   * Method called by Babel plugin with extracted styles
   */
  __withStyles(metadata: CssMetadata): StyleValue;

  /** @internal Used by babel-plugin-kstyled for dynamic css`` values. */
  __normalizeStyleValue(property: string, value: any): any;

  /** @internal Used by babel-plugin-kstyled for dynamic shorthands. */
  __normalizeStyleDeclaration(
    property: string,
    value: any,
    /** Set when the result goes to `__compose`. */
    isPart?: boolean
  ): Record<string, any>;

  /** @internal Used by babel-plugin-kstyled for interpolated declarations. */
  __mixin(value: any, props: any): Record<string, any>;

  /** @internal Used by babel-plugin-kstyled to keep mixins in source order. */
  __compose(parts: Record<string, any>[]): Record<string, any>;

  /**
   * Fallback: Called when used as tagged template without Babel transform
   */
  (strings: TemplateStringsArray, ...interpolations: any[]): StyleObject;
}

/**
 * css`` tagged template helper
 * Provides optimized inline styles similar to emotion's css``
 *
 * @example
 * ```tsx
 * import { css } from 'kstyled';
 *
 * function MyComponent({ isActive }) {
 *   return (
 *     <Text style={css`
 *       font-size: 16px;
 *       color: ${isActive ? '#007AFF' : '#8E8E93'};
 *     `}>
 *       Hello
 *     </Text>
 *   );
 * }
 * ```
 *
 * The Babel plugin will extract static styles at build time:
 * - Static styles → StyleSheet.create()
 * - Dynamic styles → computed on each render, without parsing CSS
 */
export const css: CssFactory = Object.assign(
  function cssRuntime(strings: TemplateStringsArray, ...interpolations: any[]) {
    if (!didWarnAboutRuntimeFallback) {
      didWarnAboutRuntimeFallback = true;
      console.warn(
        '[kstyled] css`` is using the runtime fallback. Add babel-plugin-kstyled to compile inline styles.'
      );
    }

    const { staticStyles, dynamicGetter } = parseCSS(strings, interpolations);
    if (!dynamicGetter) {
      return staticStyles;
    }

    try {
      const dynamicStyles = normalizeStyles(dynamicGetter({}), {});
      const styleObject = { ...staticStyles };
      assignStyle(styleObject, dynamicStyles);
      return styleObject;
    } catch (error) {
      warnAboutDynamicFailure(error);
      return staticStyles;
    }
  },
  {
    __normalizeStyleDeclaration: (
      property: string,
      value: any,
      isPart?: boolean
    ) =>
      orSkip(
        () => (isPart ? normalizePart : normalizeDeclaration)(property, value),
        {}
      ),
    __normalizeStyleValue: (property: string, value: any) =>
      orSkip(() => normalizeProperty(property, value), undefined),
    __mixin: resolveMixin,
    __compose: composeStyles,
    __withStyles: function (metadata: CssMetadata): any {
      const { compiledStyles, styleKeys, getDynamicPatch } = metadata;

      const styles: any[] = [];

      // Add compiled (static) styles
      if (compiledStyles && styleKeys) {
        for (const key of styleKeys) {
          if (key in compiledStyles) {
            styles.push(compiledStyles[key]);
          }
        }
      }

      // Add dynamic patch with automatic memoization
      // IMPORTANT: getDynamicPatch({}) is evaluated immediately here
      // The dynamic values are captured in the closure when Babel plugin creates this function
      // So SCREEN_WIDTH and other module-level constants work correctly
      if (getDynamicPatch) {
        try {
          // A mixin can bring a shorthand that has to replace static sides.
          const dynamicPatch = styles.reduce(
            (patch, style) =>
              overrideBelow(patch, StyleSheet.flatten(style) as Style),
            getDynamicPatch({}) || {}
          );

          if (dynamicPatch && Object.keys(dynamicPatch).length > 0) {
            // Automatic memoization: Create hash from dynamic values
            let hash: string;
            try {
              hash = JSON.stringify(dynamicPatch, (_key, value) =>
                value === undefined ? '__ks__undefined__' : value
              );
            } catch {
              // Fallback for non-serializable values (e.g., circular references on web)
              hash = '';
            }

            if (
              hash &&
              metadata._cachedDynamic &&
              metadata._cachedDynamic.hash === hash
            ) {
              // Check if we can reuse the cached patch
              styles.push(metadata._cachedDynamic.patch);
            } else {
              // Cache miss or non-hashable: store new patch
              if (hash) {
                metadata._cachedDynamic = { patch: dynamicPatch, hash };
              }
              styles.push(dynamicPatch);
            }
          }
        } catch (error) {
          warnAboutDynamicFailure(error);
        }
      }

      // Optimization: Return single style object if only one style exists
      // This prevents unnecessary array creation and improves performance
      // For multiple styles or when using in arrays, React Native will handle it
      if (styles.length === 1) {
        return styles[0];
      }

      return styles;
    },
  }
);

/**
 * Type helper for css`` return type
 */
export type CssResult = StyleValue;
