/**
 * Type tests for the declarations kstyled ships. `pnpm typecheck` fails when
 * one of these stops compiling, or when an expected error disappears. Nothing
 * imports this file.
 */
import { css, styled, useTheme, type DefaultTheme } from 'kstyled';
import { View } from 'react-native';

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

const Title = styled.Text<{ $large?: boolean }>`
  font-size: ${(p) => (p.$large ? 24 : undefined)}px;
`;

const Extra = styled.Pressable.attrs<{ $size?: 'small' | 'large' }>((p) => ({
  hitSlop: p.$size === 'small' ? 8 : 16,
}))`
  opacity: 1;
`;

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
