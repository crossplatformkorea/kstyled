import { transformSync } from '@babel/core';
import plugin from '../index';

function transform(
  code: string,
  options: { debug?: boolean; optimizeStatic?: boolean; strict?: boolean } = {}
) {
  const result = transformSync(code, {
    plugins: [[plugin, options]],
    filename: 'test.tsx',
    presets: ['@babel/preset-typescript'],
  });

  return result?.code || '';
}

describe('babel-plugin-kstyled', () => {
  describe('Shorthand Property Expansion', () => {
    test('should expand padding shorthand with 2 values', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`
          padding: 4px 8px;
        \`;
      `;

      const output = transform(input);

      // Should expand to longhand properties (not paddingVertical/paddingHorizontal)
      expect(output).toContain('paddingTop');
      expect(output).toContain('paddingRight');
      expect(output).toContain('paddingBottom');
      expect(output).toContain('paddingLeft');
      // Should NOT contain the shorthand 'padding' property
      expect(output).not.toContain('padding:');
    });

    test('should expand padding shorthand with 4 values', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`
          padding: 10px 20px 30px 40px;
        \`;
      `;

      const output = transform(input);

      expect(output).toContain('paddingTop');
      expect(output).toContain('paddingRight');
      expect(output).toContain('paddingBottom');
      expect(output).toContain('paddingLeft');
    });

    test('should expand margin shorthand with 2 values', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`
          margin: 12px 16px;
        \`;
      `;

      const output = transform(input);

      // Should expand to longhand properties (not marginVertical/marginHorizontal)
      expect(output).toContain('marginTop');
      expect(output).toContain('marginRight');
      expect(output).toContain('marginBottom');
      expect(output).toContain('marginLeft');
    });

    test('should expand multiple shorthand properties', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`
          padding: 14px 20px;
          margin: 8px 12px;
          background-color: red;
        \`;
      `;

      const output = transform(input);

      // Should expand all shorthands to longhand
      expect(output).toContain('paddingTop');
      expect(output).toContain('paddingRight');
      expect(output).toContain('paddingBottom');
      expect(output).toContain('paddingLeft');
      expect(output).toContain('marginTop');
      expect(output).toContain('marginRight');
      expect(output).toContain('marginBottom');
      expect(output).toContain('marginLeft');
      expect(output).toContain('backgroundColor');
    });
  });

  describe('Static Style Extraction', () => {
    test('should extract static styles to StyleSheet.create', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`
          background-color: #007AFF;
          padding: 16px;
        \`;
      `;

      const output = transform(input);

      // Should import StyleSheet
      expect(output).toContain('StyleSheet');
      // Should call StyleSheet.create
      expect(output).toContain('StyleSheet.create');
      // Should contain static values
      expect(output).toContain('#007AFF');
      expect(output).toContain('16');
    });

    test('should handle single value padding (no expansion)', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`
          padding: 16px;
        \`;
      `;

      const output = transform(input);

      // Single value should remain as 'padding', not expanded
      expect(output).toContain('padding');
      expect(output).not.toContain('paddingVertical');
      expect(output).not.toContain('paddingHorizontal');
    });

    test('should preserve the styled contract for member expressions', () => {
      const input = `
        import { styled } from 'kstyled';
        import { Typography } from './typography';

        const SectionTitle = styled(Typography.Body2)\`
          font-weight: 700;
        \`;
      `;

      const output = transform(input);

      expect(output).toContain('styled(Typography.Body2).__withStyles');
      expect(output).not.toContain('forwardRef');
    });

    test('should preserve attrs and extension APIs for static components', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`
          padding: 16px;
        \`;
      `;

      const output = transform(input, { optimizeStatic: true });

      expect(output).toContain('styled(View).__withStyles');
      expect(output).not.toContain('forwardRef');
    });
  });

  describe('Inline css Compilation', () => {
    test('should compile static and dynamic css inside functions', () => {
      const input = `
        import { css } from 'kstyled';

        function getStyle(active: boolean) {
          return css\`
            padding: 12px;
            color: \${active ? '#0A7A55' : '#687078'};
          \`;
        }
      `;

      const output = transform(input);

      expect(output).toContain('StyleSheet.create');
      expect(output).toContain("active ? '#0A7A55' : '#687078'");
      expect(output).not.toContain('css.__withStyles');
      expect(output).not.toContain('css`');
    });

    test('should emit a direct object for dynamic-only css', () => {
      const input = `
        import { css } from 'kstyled';

        const getStyle = (opacity: number) => css\`
          opacity: \${opacity};
        \`;
      `;

      const output = transform(input);

      expect(output).toContain('css.__normalizeStyleValue("opacity", opacity)');
      expect(output).not.toContain('StyleSheet.create');
      expect(output).not.toContain('css.__withStyles');
    });

    test('should normalize numeric strings in dynamic css values', () => {
      const input = `
        import { css } from 'kstyled';

        const getStyle = (loading: boolean) => css\`
          opacity: \${loading ? '0' : '1'};
        \`;
      `;

      const output = transform(input);

      expect(output).toContain(
        "css.__normalizeStyleValue(\"opacity\", loading ? '0' : '1')"
      );
    });

    test('should expand a dynamic shorthand value at runtime', () => {
      const input = `
        import { css } from 'kstyled';

        const getStyle = (spacing: string) => css\`
          padding: \${spacing};
        \`;
      `;

      const output = transform(input);

      expect(output).toContain(
        '...css.__normalizeStyleDeclaration("padding", spacing)'
      );
      expect(output).not.toContain(
        'padding: css.__normalizeStyleValue("padding", spacing)'
      );
    });
  });

  describe('Dynamic Style Generation', () => {
    test('should generate getDynamicPatch for prop-based styles', () => {
      const input = `
        import { styled } from 'kstyled';
        import { Pressable } from 'react-native';

        const Button = styled(Pressable)\`
          padding: 14px 20px;
          background-color: \${(p) => p.$variant === 'primary' ? '#007AFF' : '#FF3B30'};
        \`;
      `;

      const output = transform(input);

      // Should have getDynamicPatch function
      expect(output).toContain('getDynamicPatch');
      // Should have static padding styles expanded to longhand
      expect(output).toContain('paddingTop');
      expect(output).toContain('paddingRight');
      expect(output).toContain('paddingBottom');
      expect(output).toContain('paddingLeft');
      // Dynamic function should be called with (p)
      expect(output).toMatch(/backgroundColor.*\(p\)/);
    });

    test('should call arrow functions immediately with (p)', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`
          opacity: \${(p) => p.$visible ? 1 : 0};
        \`;
      `;

      const output = transform(input);

      // The arrow function should be called with (p)
      expect(output).toMatch(/opacity.*\(p\)/);
      expect(output).toContain('getDynamicPatch');
    });

    test('should expand dynamic shorthand and compile dynamic transforms', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`
          padding: \${p => p.$vertical}px \${p => p.$horizontal}px;
          transform: translateY(\${p => p.$offset}px) scale(\${p => p.$scale});
        \`;
      `;

      const output = transform(input);

      expect(output).toContain('paddingTop');
      expect(output).toContain('paddingRight');
      expect(output).toContain('paddingBottom');
      expect(output).toContain('paddingLeft');
      expect(output).toContain('translateY');
      expect(output).toContain('scale');
      expect(output).toContain('p.$offset');
      expect(output).toContain('p.$scale');
    });
  });

  describe('Hybrid Styles (Static + Dynamic)', () => {
    test('should separate static and dynamic styles correctly', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Card = styled(View)\`
          padding: 16px;
          border-radius: 12px;
          background-color: \${(p) => p.$selected ? '#007AFF' : '#FFFFFF'};
        \`;
      `;

      const output = transform(input);

      // Static styles should be in StyleSheet.create
      expect(output).toContain('StyleSheet.create');
      expect(output).toContain('padding');
      expect(output).toContain('borderRadius');

      // Dynamic styles should be in getDynamicPatch
      expect(output).toContain('getDynamicPatch');
      expect(output).toContain('backgroundColor');
    });
  });

  describe('.attrs() Pattern', () => {
    test('should handle .attrs() with static styles', () => {
      const input = `
        import { styled } from 'kstyled';
        import { TextInput } from 'react-native';

        const Input = styled(TextInput).attrs({
          placeholder: 'Enter text',
          accessibilityLabel: 'Text input'
        })\`
          padding: 12px 16px;
          border-radius: 8px;
        \`;
      `;

      const output = transform(input);

      // Should expand padding shorthand to longhand
      expect(output).toContain('paddingTop');
      expect(output).toContain('paddingRight');
      expect(output).toContain('paddingBottom');
      expect(output).toContain('paddingLeft');
      // Should have attrs
      expect(output).toContain('attrs');
      expect(output).toContain('placeholder');
    });

    test('should compile attrs on styled shortcuts', () => {
      const input = `
        import { styled } from 'kstyled';

        const Input = styled.TextInput.attrs({
          accessibilityLabel: 'Search'
        })\`
          min-height: 44px;
        \`;
      `;

      const output = transform(input);

      expect(output).toContain('__withStyles');
      expect(output).toContain('accessibilityLabel');
      expect(output).toContain('TextInput');
    });
  });

  describe('CSS Property Conversion', () => {
    test('should convert CSS properties to React Native properties', () => {
      const input = `
        import { styled } from 'kstyled';
        import { Text } from 'react-native';

        const Label = styled(Text)\`
          font-size: 16px;
          font-weight: bold;
          line-height: 24px;
        \`;
      `;

      const output = transform(input);

      // Should convert to camelCase
      expect(output).toContain('fontSize');
      expect(output).toContain('fontWeight');
      expect(output).toContain('lineHeight');
    });
  });

  describe('Complex Real-World Scenarios', () => {
    test('should handle complex button with shorthand and dynamic styles', () => {
      const input = `
        import { styled } from 'kstyled';
        import { Pressable } from 'react-native';

        const DynamicButton = styled(Pressable)\`
          padding: 14px 20px;
          border-radius: 8px;
          align-items: center;
          margin-vertical: 6px;
          background-color: \${(p) => {
            if (p.$variant === 'primary') return '#007AFF';
            if (p.$variant === 'danger') return '#FF3B30';
            return '#34C759';
          }};
        \`;
      `;

      const output = transform(input);

      // Static styles - padding shorthand expanded to longhand
      expect(output).toContain('paddingTop');
      expect(output).toContain('paddingRight');
      expect(output).toContain('paddingBottom');
      expect(output).toContain('paddingLeft');
      expect(output).toContain('borderRadius');
      expect(output).toContain('alignItems');
      expect(output).toContain('marginVertical');

      // Dynamic backgroundColor
      expect(output).toContain('getDynamicPatch');
      expect(output).toContain('backgroundColor');
      // Function should be called with (p) - check for the pattern (with multiline support)
      expect(output).toMatch(/backgroundColor[\s\S]*?\)\(p\)/);
    });

    test('should not break when styled is not imported', () => {
      const input = `
        import { View } from 'react-native';
        const Box = View;
      `;

      const output = transform(input);

      // Should not transform anything
      expect(output).not.toContain('StyleSheet');
      expect(output).toContain('const Box = View');
    });
  });

  describe('Error Prevention', () => {
    test('should handle empty template literal', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`\`;
      `;

      const output = transform(input);

      // Should not crash
      expect(output).toBeDefined();
    });

    test('should handle invalid CSS gracefully', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`
          invalid-property: value;
          padding: 16px;
        \`;
      `;

      const output = transform(input);

      // Should still process valid properties
      expect(output).toContain('padding');
      expect(output).toBeDefined();
    });
  });

  describe('Template Literal Interpolation with Units', () => {
    test('should handle interpolation with px unit suffix', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`
          width: \${({$size = 'medium'}) =>
            $size === 'small' ? 16 : $size === 'large' ? 24 : 20}px;
          height: \${({$size = 'medium'}) =>
            $size === 'small' ? 16 : $size === 'large' ? 24 : 20}px;
          border-radius: \${({$size = 'medium'}) =>
            $size === 'small' ? 8 : $size === 'large' ? 12 : 10}px;
        \`;
      `;

      const output = transform(input);

      // Should contain width, height, borderRadius
      expect(output).toContain('width');
      expect(output).toContain('height');
      expect(output).toContain('borderRadius');
      // The px suffix should be stripped automatically
      // Values should be numbers, not strings with 'px'
      expect(output).not.toContain('px');
      expect(output).toBeDefined();
    });

    test('should handle simple interpolation with px unit', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const SIZE = 16;
        const Box = styled(View)\`
          width: \${SIZE}px;
          height: \${SIZE}px;
        \`;
      `;

      const output = transform(input);

      expect(output).toContain('width');
      expect(output).toContain('height');
      // px should be stripped from interpolations
      expect(output).not.toContain('px');
      expect(output).toBeDefined();
    });

    test('should handle multiple units in interpolations', () => {
      const input = `
        import { styled } from 'kstyled';
        import { Text } from 'react-native';

        const FONT_SIZE = 14;
        const LINE_HEIGHT = 20;
        const Label = styled(Text)\`
          font-size: \${FONT_SIZE}px;
          line-height: \${LINE_HEIGHT}px;
          letter-spacing: \${0.5}px;
        \`;
      `;

      const output = transform(input);

      expect(output).toContain('fontSize');
      expect(output).toContain('lineHeight');
      expect(output).toContain('letterSpacing');
      // All px units should be stripped
      expect(output).not.toContain('px');
    });

    test('should handle string values with px units from functions', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`
          width: \${({$size = 'medium'}) =>
            $size === 'small' ? '16px' : $size === 'large' ? '24px' : '20px'};
          height: \${({$size = 'medium'}) =>
            $size === 'small' ? '16px' : $size === 'large' ? '24px' : '20px'};
          border-radius: \${({$size = 'medium'}) =>
            $size === 'small' ? '8px' : $size === 'large' ? '12px' : '10px'};
        \`;
      `;

      const output = transform(input);

      expect(output).toContain('width');
      expect(output).toContain('height');
      expect(output).toContain('borderRadius');
      // String values like '16px' are preserved in the function
      // They will be normalized at runtime by normalizeStyleValue
      expect(output).toContain('16px');
      expect(output).toContain('24px');
      expect(output).toContain('20px');
      expect(output).toBeDefined();
    });
  });

  describe('Comprehensive React Native Property Support', () => {
    test('should support all ViewStyle border properties', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Card = styled(View)\`
          border-width: 1px;
          border-color: #ccc;
          border-style: solid;
          border-start-width: 1px;
          border-end-width: 1px;
          border-start-color: purple;
          border-end-color: orange;
          border-block-color: pink;
          border-start-start-radius: 4px;
          border-end-end-radius: 4px;
        \`;
      `;

      const output = transform(input);
      expect(output).toContain('borderWidth');
      expect(output).toContain('borderColor');
      expect(output).toContain('borderStyle');
      expect(output).toContain('borderStartWidth');
      expect(output).toContain('borderEndWidth');
      expect(output).toContain('borderStartColor');
      expect(output).toContain('borderEndColor');
      expect(output).toContain('borderBlockColor');
      expect(output).toContain('borderStartStartRadius');
      expect(output).toContain('borderEndEndRadius');
    });

    test('should support all shadow properties', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Shadow = styled(View)\`
          shadow-color: #000;
          shadow-opacity: 0.25;
          shadow-radius: 8px;
          elevation: 5;
        \`;
      `;

      const output = transform(input);
      expect(output).toContain('shadowColor');
      expect(output).toContain('shadowOpacity');
      expect(output).toContain('shadowRadius');
      expect(output).toContain('elevation');
    });

    test('should serialize transform arrays and shadow offsets', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Floating = styled(View)\`
          transform: translateY(-9px) scale(1.05) rotate(2deg);
          shadow-offset: 0px 4px;
        \`;
      `;

      const output = transform(input);

      expect(output).toContain('translateY: -9');
      expect(output).toContain('scale: 1.05');
      expect(output).toContain('rotate: "2deg"');
      expect(output).toContain('shadowOffset');
      expect(output).toContain('width: 0');
      expect(output).toContain('height: 4');
      expect(output).not.toContain('transform: null');
    });

    test('should support all layout properties including margin/padding start/end', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Layout = styled(View)\`
          aspect-ratio: 1.5;
          margin-start: 5px;
          margin-end: 5px;
          margin-block: 10px;
          padding-start: 5px;
          padding-end: 5px;
          padding-block: 10px;
          position: absolute;
          start: 0px;
          end: 0px;
        \`;
      `;

      const output = transform(input);
      expect(output).toContain('aspectRatio');
      expect(output).toContain('marginStart');
      expect(output).toContain('marginEnd');
      expect(output).toContain('marginBlock');
      expect(output).toContain('paddingStart');
      expect(output).toContain('paddingEnd');
      expect(output).toContain('paddingBlock');
      expect(output).toContain('start');
      expect(output).toContain('end');
    });

    test('should support all flexbox properties including gap', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Flex = styled(View)\`
          gap: 8px;
          row-gap: 8px;
          column-gap: 8px;
          align-content: flex-start;
        \`;
      `;

      const output = transform(input);
      expect(output).toContain('rowGap');
      expect(output).toContain('columnGap');
      expect(output).toContain('gap');
      expect(output).toContain('alignContent');
    });

    test('should support all TextStyle properties', () => {
      const input = `
        import { styled } from 'kstyled';
        import { Text } from 'react-native';

        const StyledText = styled(Text)\`
          font-variant: small-caps;
          letter-spacing: 0.5px;
          text-align-vertical: center;
          text-decoration-line: underline;
          text-decoration-color: red;
          text-decoration-style: solid;
          text-shadow-color: #000;
          text-shadow-radius: 2px;
          vertical-align: middle;
          writing-direction: ltr;
          user-select: text;
        \`;
      `;

      const output = transform(input);
      expect(output).toContain('fontVariant');
      expect(output).toContain('letterSpacing');
      expect(output).toContain('textAlignVertical');
      expect(output).toContain('textDecorationLine');
      expect(output).toContain('textDecorationColor');
      expect(output).toContain('textDecorationStyle');
      expect(output).toContain('textShadowColor');
      expect(output).toContain('textShadowRadius');
      expect(output).toContain('verticalAlign');
      expect(output).toContain('writingDirection');
      expect(output).toContain('userSelect');
    });

    test('should support all ImageStyle properties', () => {
      const input = `
        import { styled } from 'kstyled';
        import { Image } from 'react-native';

        const StyledImage = styled(Image)\`
          resize-mode: cover;
          object-fit: contain;
          tint-color: blue;
          overlay-color: rgba(0,0,0,0.5);
          backface-visibility: hidden;
        \`;
      `;

      const output = transform(input);
      expect(output).toContain('resizeMode');
      expect(output).toContain('objectFit');
      expect(output).toContain('tintColor');
      expect(output).toContain('overlayColor');
      expect(output).toContain('backfaceVisibility');
    });

    test('should support New Architecture properties', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const NewArch = styled(View)\`
          outline-color: blue;
          outline-width: 2px;
          outline-style: solid;
          outline-offset: 4px;
          pointer-events: auto;
          cursor: pointer;
        \`;
      `;

      const output = transform(input);
      expect(output).toContain('outlineColor');
      expect(output).toContain('outlineWidth');
      expect(output).toContain('outlineStyle');
      expect(output).toContain('outlineOffset');
      expect(output).toContain('pointerEvents');
      expect(output).toContain('cursor');
    });

    test('should support both kebab-case and camelCase', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Mixed = styled(View)\`
          background-color: red;
          backgroundColor: blue;
          border-radius: 8px;
          borderRadius: 4px;
        \`;
      `;

      const output = transform(input);
      // Both should be converted to camelCase
      expect(output).toContain('backgroundColor');
      expect(output).toContain('borderRadius');
    });

    test('should support percentage values', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Percent = styled(View)\`
          width: 50%;
          height: 100%;
          margin: 10%;
          padding: 5%;
        \`;
      `;

      const output = transform(input);
      expect(output).toContain('"50%"');
      expect(output).toContain('"100%"');
      expect(output).toContain('"10%"');
      expect(output).toContain('"5%"');
    });

    test('should support unitless numbers', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Box = styled(View)\`
          padding: 16;
          margin: 8;
          border-radius: 12;
          opacity: 0.5;
        \`;
      `;

      const output = transform(input);
      expect(output).toContain('padding: 16');
      expect(output).toContain('margin: 8');
      expect(output).toContain('borderRadius: 12');
      expect(output).toContain('opacity: 0.5');
    });

    test('should support mixed unitless and px values', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Mixed = styled(View)\`
          padding: 16px 24;
          margin: 8 12px;
          border-radius: 8;
          border-width: 1px;
        \`;
      `;

      const output = transform(input);
      // Should expand shorthand to longhand
      expect(output).toContain('paddingTop');
      expect(output).toContain('paddingRight');
      expect(output).toContain('paddingBottom');
      expect(output).toContain('paddingLeft');
      expect(output).toContain('marginTop');
      expect(output).toContain('marginRight');
      expect(output).toContain('marginBottom');
      expect(output).toContain('marginLeft');
      expect(output).toContain('borderRadius');
      expect(output).toContain('borderWidth');
    });

    test('should support negative unitless numbers', () => {
      const input = `
        import { styled } from 'kstyled';
        import { View } from 'react-native';

        const Negative = styled(View)\`
          margin-top: -10;
          margin-left: -5px;
          top: -20;
        \`;
      `;

      const output = transform(input);
      expect(output).toContain('marginTop: -10');
      expect(output).toContain('marginLeft: -5');
      expect(output).toContain('top: -20');
    });
  });

  describe('Imports and scope', () => {
    const count = (text: string, part: string) => text.split(part).length - 1;

    test('should follow import aliases', () => {
      const output = transform(`
        import { styled as s, css as c, styled } from 'kstyled';
        const A = s.View\`opacity: 1;\`;
        const B = styled.View\`opacity: 1;\`;
        const C = (x) => c\`opacity: \${x};\`;
      `);

      expect(output).toContain('s(_View).__withStyles');
      expect(output).toContain('styled(_View).__withStyles');
      expect(output).toContain('c.__normalizeStyleValue("opacity", x)');
      expect(output).not.toContain('`');
    });

    test('should compile namespace imports', () => {
      const output = transform(`
        import * as K from 'kstyled';
        const A = K.styled.View\`opacity: 1;\`;
        const B = (x) => K.css\`opacity: \${x};\`;
      `);

      expect(output).toContain('K.styled(_View).__withStyles');
      expect(output).toContain('K.css.__normalizeStyleValue("opacity", x)');
    });

    test('should leave shadowed names alone', () => {
      const output = transform(`
        import { css, styled } from 'kstyled';
        const a = (css) => css\`color: red;\`;
        const b = (styled) => styled.View\`color: red;\`;
        const c = css\`color: red;\`;
      `);

      expect(output).toContain('css => css`color: red;`');
      expect(output).toContain('styled => styled.View`color: red;`');
      expect(output).toContain('const c = __ks0.base');
    });

    test('should ignore the same names from another package', () => {
      const output = transform(`
        import { css } from 'other';
        import { styled } from 'kstyled';
        const a = css\`color: red;\`;
        const B = styled.View\`opacity: 1;\`;
      `);

      expect(output).toContain('css`color: red;`');
    });

    test('should not capture a variable named p', () => {
      const output = transform(`
        import { styled } from 'kstyled';
        const p = { size: 4 };
        const A = styled.View\`
          width: \${p.size}px;
          color: \${(p) => p.$color};
        \`;
      `);

      expect(output).toContain('getDynamicPatch: _props =>');
      expect(output).toContain('width: p.size');
      expect(output).toContain('(p => p.$color)(_props)');
    });

    test('should add each import once and avoid taken names', () => {
      const output = transform(`
        import { styled } from 'kstyled';
        const __ks0 = 'mine';
        const A = styled.View\`opacity: 1;\`;
        const B = styled.View\`opacity: 0.5;\`;
        export { __ks0 };
      `);

      expect(count(output, 'View as _View')).toBe(1);
      expect(count(output, 'const __ks0 =')).toBe(1);
      expect(output.indexOf('opacity: 1')).toBeLessThan(
        output.indexOf('opacity: 0.5')
      );
    });

    test('should not change its own output', () => {
      const once = transform(`
        import { styled, css } from 'kstyled';
        const A = styled.View\`padding: 4px 8px; color: \${(p) => p.$c};\`;
        const b = (x) => css\`opacity: 1; color: \${x};\`;
      `);

      expect(transform(once)).toBe(once);
    });

    test('should start every file from scratch', () => {
      const input = `
        import { styled } from 'kstyled';
        const A = styled.View\`opacity: 1; border: \${x} solid red;\`;
      `;

      expect(transform(input)).toBe(transform(input));
    });
  });

  describe('Diagnostics', () => {
    let warn: jest.SpyInstance;
    beforeEach(() => {
      warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });
    afterEach(() => warn.mockRestore());

    test('should compile chained attrs', () => {
      const output = transform(
        `
        import { styled } from 'kstyled';
        const A = styled.View.attrs({ a: 1 }).attrs((p) => ({ b: 2 }))\`
          opacity: 1;
        \`;
      `,
        { strict: true }
      );

      expect(output).toContain('.__withStyles(');
      expect(output).not.toContain('`');
    });

    test('should fail in strict mode when attrs is not called', () => {
      const input = `
        import { styled } from 'kstyled';
        const A = styled.View.attrs\`opacity: 1;\`;
      `;

      expect(() => transform(input, { strict: true })).toThrow(
        '.attrs must be called before the template'
      );
    });

    test.each([
      ['color red;', '"color red" is not a declaration'],
      ['color: red\n opacity: 1;', 'looks like it is missing a semicolon'],
      ['&:hover { color: red; }', 'nested block "&:hover { ... }"'],
    ])('should point at %j', (css, message) => {
      transform(
        `import { styled } from 'kstyled';\nconst A = styled.View\`${css}\`;`
      );

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain('test.tsx:2:11');
      expect(warn.mock.calls[0][0]).toContain(message);
    });

    test('should not warn about valid CSS', () => {
      transform(`
        import { styled } from 'kstyled';
        const A = styled.View\`
          /* a: b */
          color: \${(p) => p.$c}; // note
          \${(p) => p.$mixin}
          box-shadow:
            0 1px 2px red,
            0 2px 4px blue;
        \`;
      `);

      expect(warn).not.toHaveBeenCalled();
    });
  });

  test('should map generated code back to the template', () => {
    const code = [
      "import { styled } from 'kstyled';",
      '',
      'const A = styled.View`opacity: 1; width: ${(p) => p.$w}px;`;',
    ].join('\n');
    const result = transformSync(code, {
      plugins: [[plugin, {}]],
      filename: 'test.js',
      configFile: false,
      sourceMaps: true,
    });
    const lines = (result?.code || '').split('\n');
    const decoded = result!.map!;
    expect(decoded.sources).toEqual(['test.js']);
    const { TraceMap, originalPositionFor } = jest.requireActual<
      typeof import('@jridgewell/trace-mapping')
    >('@jridgewell/trace-mapping');
    const map = new TraceMap(JSON.stringify(decoded));
    for (const text of ['StyleSheet.create(', 'p.$w', '__withStyles(']) {
      const line = lines.findIndex((entry) => entry.includes(text));
      expect(line).toBeGreaterThan(-1);
      expect(
        originalPositionFor(map, {
          line: line + 1,
          column: lines[line].indexOf(text),
        }).line
      ).toBe(3);
    }
  });
});
