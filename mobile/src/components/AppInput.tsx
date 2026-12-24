import { useState, type ReactNode } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './AppText';

export interface AppInputProps extends Omit<TextInputProps, 'style'> {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string | null;
  helperText?: string;
  disabled?: boolean;
  rightAccessory?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

export function AppInput({
  label,
  value,
  onChangeText,
  error,
  helperText,
  disabled = false,
  rightAccessory,
  containerStyle,
  inputStyle,
  onFocus,
  onBlur,
  ...rest
}: AppInputProps) {
  const { colors, spacing, radius, typography, componentSize } = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error ? colors.danger : focused ? colors.focus : colors.borderControl;

  return (
    <View style={[{ gap: spacing[2] }, containerStyle]}>
      <AppText variant="labelMd" color={disabled ? 'muted' : 'default'}>
        {label}
      </AppText>
      <View
        style={[
          styles.field,
          {
            minHeight: componentSize.inputMinHeight,
            borderRadius: radius.input,
            borderColor,
            borderWidth: focused || error ? 2 : 1,
            backgroundColor: disabled ? colors.disabledSurface : colors.surface,
            paddingLeft: spacing[4],
            paddingRight: rightAccessory ? spacing[1] : spacing[4],
          },
        ]}
      >
        <TextInput
          {...rest}
          accessibilityLabel={label}
          accessibilityHint={helperText}
          accessibilityState={{ disabled }}
          editable={!disabled}
          value={value}
          onChangeText={onChangeText}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          placeholderTextColor={colors.textMuted}
          style={[
            styles.input,
            {
              color: disabled ? colors.onDisabled : colors.text,
              fontSize: typography.bodyMd.fontSize,
              lineHeight: typography.bodyMd.lineHeight,
            },
            inputStyle,
          ]}
        />
        {rightAccessory ? <View style={styles.accessory}>{rightAccessory}</View> : null}
      </View>
      {error ? (
        <AppText variant="bodySm" color="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : helperText ? (
        <AppText variant="bodySm" color="muted">
          {helperText}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    paddingVertical: 0,
  },
  accessory: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
