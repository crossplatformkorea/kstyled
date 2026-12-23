/* eslint-disable @typescript-eslint/no-empty-object-type, @typescript-eslint/no-explicit-any */
import type {
  ComponentProps,
  ComponentPropsWithRef,
  ComponentType,
} from 'react';
import type {
  ColorValue,
  ImageStyle,
  StyleProp,
  TextStyle,
  ViewStyle,
} from 'react-native';

/**
 * Union of all React Native style types
 */
export type RNStyle = ViewStyle | TextStyle | ImageStyle;

/**
 * Style object that can be used in StyleSheet.create
 * This is a union of all React Native style types
 */
export type StyleObject = ViewStyle & TextStyle & ImageStyle;

/**
 * A style known by its number, from React Native versions that had them.
 * Declared here because React Native 0.88 no longer exports the type.
 */
type RegisteredStyle<T> = number & { __registeredStyleBrand: T };

/**
 * Compiled style reference injected by Babel plugin
 * Values are native registered styles or React Native Web style objects.
 */
export type CompiledStyle = StyleObject | RegisteredStyle<StyleObject>;

export type CompiledStyles = Record<string, CompiledStyle>;

/**
 * What a theme has when nothing narrows it.
 */
export interface BaseTheme {
  colors: Record<string, string>;
  space?: Record<string, number>;
  radii?: Record<string, number>;
  fontSizes?: Record<string, number>;
  fonts?: Record<string, string>;
  [key: string]: unknown;
}

/**
 * Theme type that styled components and `useTheme` see.
 *
 * Augment it to describe your own theme. The properties are inherited, so an
 * augmentation can narrow them:
 *
 * ```ts
 * declare module 'kstyled' {
 *   interface DefaultTheme {
 *     colors: { primary: string };
 *   }
 * }
 * ```
 */
export interface DefaultTheme extends BaseTheme {}

/**
 * Theme context value
 */
export interface ThemeContextValue {
  theme: DefaultTheme;
}

/**
 * Props that should be filtered out before passing to React Native components
 * All props starting with $ are transient props
 */
export type TransientProps<P = {}> = {
  [K in keyof P as K extends `$${string}` ? K : never]: P[K];
};

/**
 * Props that should be passed to the underlying component
 */
export type ForwardedProps<P = {}> = Omit<P, keyof TransientProps<P>>;

/**
 * Extract attrs props type from component
 */
export type AttrsProps<T> =
  T extends StyledComponent<any, any, infer A> ? A : {};

/**
 * The `as` prop allows changing the component type
 */
export interface AsProp<C extends ComponentType<any> = ComponentType<any>> {
  as?: C;
}

/**
 * Props of a component including its `ref`, which `ComponentProps` leaves out
 * for classes. React Native's own components are classes in its older types.
 */
type PropsAndRef<C extends ComponentType<any>> =
  'ref' extends keyof ComponentProps<C>
    ? ComponentProps<C>
    : ComponentPropsWithRef<C>;

/**
 * Styled component props combine original props + as prop
 * AttrsP represents props provided by .attrs() which become optional
 */
export type StyledComponentProps<
  C extends ComponentType<any>,
  P = {},
  AttrsP = {},
> = Omit<PropsAndRef<C>, keyof P | keyof AttrsP> & P & Partial<AttrsP> & AsProp;

/**
 * What an interpolation gives: a value, which may be a `PlatformColor` or a
 * transform array, or whole declarations as a string, a style object or a css``
 * style. Falsy values add nothing.
 */
export type InterpolationValue =
  | StyleProp<StyleObject>
  | ColorValue
  | ViewStyle['transform']
  | string
  | number
  | boolean;

/**
 * Interpolation function type
 */
export type Interpolation<P = {}> = (
  props: P & { theme: DefaultTheme }
) => InterpolationValue;

/**
 * Template literal or interpolation array
 */
export type TemplateStringsArray = ReadonlyArray<string>;

/**
 * Style variant configuration
 */
export interface VariantConfig<P = {}> {
  [key: string]: StyleObject | Interpolation<P>;
}

/**
 * Variants configuration object
 */
export interface VariantsConfig<P = {}> {
  [variantName: string]: VariantConfig<P>;
}

/**
 * Attrs function type for setting default props
 */
export type AttrsFunction<P = {}> = (
  props: P & { theme: DefaultTheme }
) => // `any`, because an interface is not assignable to Record<string, unknown>.
Partial<P> & Record<string, any>;

/**
 * Styled component with attrs and other methods
 * AttrsP tracks which props were added via .attrs() to make them optional
 */
export type StyledComponent<
  C extends ComponentType<any>,
  P = {},
  AttrsP = {},
> = ComponentType<StyledComponentProps<C, P, AttrsP>> & {
  attrs<NewAttrs extends Record<string, unknown>>(
    attrs: NewAttrs | AttrsFunction<P & Partial<NewAttrs>>
  ): StyledComponent<C, P, AttrsP & NewAttrs>;
};

/**
 * Styled factory for component shortcuts
 */
export interface StyledFactory<C extends ComponentType<any>> {
  <P = {}>(
    strings: TemplateStringsArray,
    ...interpolations: Array<Interpolation<P> | InterpolationValue>
  ): StyledComponent<C, P>;
}

/**
 * Main styled function signature with component shortcuts
 */
export interface StyledFunction {
  <C extends ComponentType<any>, P = {}>(
    component: C
  ): (
    strings: TemplateStringsArray,
    ...interpolations: Array<Interpolation<P> | InterpolationValue>
  ) => StyledComponent<C, P>;

  // Component shortcuts
  View: StyledFactory<typeof import('react-native').View>;
  Text: StyledFactory<typeof import('react-native').Text>;
  Image: StyledFactory<typeof import('react-native').Image>;
  ImageBackground: StyledFactory<typeof import('react-native').ImageBackground>;
  ActivityIndicator: StyledFactory<
    typeof import('react-native').ActivityIndicator
  >;
  KeyboardAvoidingView: StyledFactory<
    typeof import('react-native').KeyboardAvoidingView
  >;
  ScrollView: StyledFactory<typeof import('react-native').ScrollView>;
  Switch: StyledFactory<typeof import('react-native').Switch>;
  TouchableHighlight: StyledFactory<
    typeof import('react-native').TouchableHighlight
  >;
  TouchableOpacity: StyledFactory<
    typeof import('react-native').TouchableOpacity
  >;
  Pressable: StyledFactory<typeof import('react-native').Pressable>;
  TextInput: StyledFactory<typeof import('react-native').TextInput>;
  SafeAreaView: StyledFactory<typeof import('react-native').SafeAreaView>;
  FlatList: StyledFactory<typeof import('react-native').FlatList>;
  SectionList: StyledFactory<typeof import('react-native').SectionList>;
}

/**
 * Runtime style combiner - merges base styles, variants, and dynamic patches
 */
export interface StyleCombiner {
  (
    compiledStyles: CompiledStyles,
    styleKeys: string[],
    dynamicStyles?: StyleProp<StyleObject>
  ): StyleProp<StyleObject>[];
}

// Re-export types from styled-types for convenience
export type {
  StyleMetadata,
  DynamicPatchFunction,
  PropsWithTheme,
} from './styled-types';
