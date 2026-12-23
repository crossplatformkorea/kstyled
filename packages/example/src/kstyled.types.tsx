/**
 * Type tests for the declarations kstyled ships. `pnpm typecheck` fails when
 * one of these stops compiling, or when an expected error disappears. Nothing
 * imports this file.
 */
import { css, styled, useTheme, type DefaultTheme } from 'kstyled';
import { Component, createRef, type ComponentRef } from 'react';
import { PlatformColor, View } from 'react-native';

export const Themed = styled(View)`
  color: ${(p) => p.theme.colors.accent};
  opacity: ${(p) => (p.theme.isDark ? 0.8 : 1)};
`;

const tone = (p: { theme: DefaultTheme }) =>
  // @ts-expect-error The theme has no such color.
  p.theme.colors.nope;
export const UnknownColor = styled.View`
  background-color: ${tone};
`;

const raised = css`
  elevation: 4;
`;
export const Mixins = styled(View)<{ $raised: boolean }>`
  ${raised}
  ${false}
  ${null}
  ${{ opacity: 1 }}
  ${(p) => p.$raised && raised}
  ${(p) => p.$raised && 'opacity: 0.5;'}
`;

export const NativeValues = styled.View<{ $offset?: number }>`
  background-color: ${PlatformColor('label')};
  border-color: ${() => PlatformColor('separator')};
  transform: ${(p) => [
    { translateX: `${p.$offset || 0}px` },
    { translateY: '10px' },
    { scale: 1.5 },
  ]};
`;

const Title = styled.Text<{ $large?: boolean }>`
  font-size: ${(p) => (p.$large ? 24 : undefined)}px;
`;

const Extra = styled.Pressable.attrs<{ $size?: 'small' | 'large' }>((p) => ({
  hitSlop: p.$size === 'small' ? 8 : 16,
}))`
  opacity: 1;
  padding: ${(p) => (p.$size === 'small' ? 8 : 16)}px;
`;
// Attrs give defaults, so the props they add stay optional.
export const AttrsProps = styled.View.attrs<{ $size?: number }>({
  $size: 1,
})<{ $on: boolean }>`
  width: ${(p) => (p.$on ? p.$size : 0)}px;
  height: ${(p) =>
    // @ts-expect-error Neither attrs nor the props have it.
    p.$nope}px;
`;

class ClassComponent extends Component<{ label?: string }> {
  focus() {}
}
const StyledClass = styled(ClassComponent)`
  opacity: 1;
`;
const ExtendedClass = styled(StyledClass)`
  opacity: 1;
`;
const ExtendedView = styled(styled.View`
  opacity: 1;
`)`
  opacity: 1;
`;
const classRef = createRef<ClassComponent>();
const viewRef = createRef<ComponentRef<typeof View>>();

export function Refs() {
  return (
    <>
      <StyledClass ref={classRef} label="a" />
      <ExtendedClass ref={classRef} label="a" />
      <ExtendedClass ref={(instance) => instance?.focus()} />
      <ExtendedView ref={viewRef} />
      <ExtendedView ref={(view) => view?.measure(() => undefined)} />
      {/* @ts-expect-error The ref of another component. */}
      <StyledClass ref={viewRef} />
    </>
  );
}

export function Usage() {
  const { colors } = useTheme();

  return (
    <Themed style={[raised, { backgroundColor: colors.surface }]}>
      <Mixins $raised />
      {/* @ts-expect-error $raised is required. */}
      <Mixins />
      <Title $large numberOfLines={2} />
      {/* @ts-expect-error Shortcuts check the props of their component. */}
      <Title numberOfLines="two" />
      <Extra $size="small" onPress={() => undefined} />
    </Themed>
  );
}

interface NativeProps {
  testID?: string;
}
type NativeAttrs = { testID?: string };
const nativeProps: NativeProps = { testID: 'card' };
// An interface has no index signature, so it is not a Record<string, unknown>.
export const FromInterface = styled(View).attrs<NativeAttrs>(() => nativeProps)`
  opacity: 1;
`;
