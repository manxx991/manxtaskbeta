import { AppInput, type AppInputProps } from './AppInput';

export type CurrencyInputProps = Omit<AppInputProps, 'keyboardType' | 'inputMode'>;

/** Rupiah amount input using the numeric keyboard; stores raw digits, formats only for display. */
export function CurrencyInput(props: CurrencyInputProps) {
  return (
    <AppInput
      {...props}
      keyboardType="number-pad"
      inputMode="numeric"
      placeholder={props.placeholder ?? '0'}
    />
  );
}
