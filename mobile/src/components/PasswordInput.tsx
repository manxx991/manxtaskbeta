import { useState } from 'react';
import { AppInput, type AppInputProps } from './AppInput';
import { IconButton } from './IconButton';

export type PasswordInputProps = Omit<AppInputProps, 'rightAccessory' | 'secureTextEntry'>;

export function PasswordInput(props: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <AppInput
      {...props}
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      rightAccessory={
        <IconButton
          iconName={visible ? 'eye-off-outline' : 'eye-outline'}
          accessibilityLabel={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
          onPress={() => setVisible((current) => !current)}
        />
      }
    />
  );
}
