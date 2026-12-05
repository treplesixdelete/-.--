import { ComponentType, useState } from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { glassTokens } from './glass';

type Props = TextInputProps & {
  label?: string;
  error?: string;
  /** Компонент поля (например BottomSheetTextInput внутри шторки) */
  as?: ComponentType<TextInputProps>;
};

export function Input({ label, error, style, multiline, onFocus, onBlur, as, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  const Field = as ?? TextInput;

  return (
    <View style={styles.wrapper}>
      {label && <Text style={styles.label}>{label}</Text>}
      <Field
        placeholderTextColor={glassTokens.inkMuted}
        multiline={multiline}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          multiline && styles.multiline,
          focused && styles.focused,
          !!error && styles.errorBorder,
          style,
        ]}
        {...rest}
      />
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 12 },
  label: {
    fontSize: 11.5,
    fontWeight: '600',
    color: glassTokens.inkSecondary,
    marginBottom: 5,
    letterSpacing: 0.2,
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.50)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.76)',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11.5,
    fontSize: 14.5,
    color: glassTokens.ink,
  },
  multiline: { minHeight: 84, textAlignVertical: 'top' },
  focused: { borderColor: glassTokens.ink, backgroundColor: 'rgba(255, 255, 255, 0.80)' },
  errorBorder: { borderColor: glassTokens.danger },
  error: { fontSize: 11.5, color: glassTokens.danger, marginTop: 4 },
});
