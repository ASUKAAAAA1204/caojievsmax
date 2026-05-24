import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
  type ViewProps
} from 'react-native';

import { sacredTheme } from './theme';

export function SacredPanel({ children, style, ...props }: ViewProps) {
  return (
    <View style={[styles.panel, style]} {...props}>
      <View style={styles.topAccent} />
      {children}
    </View>
  );
}

export function SacredCallout({ index, title, text }: { index: string; title: string; text: string }) {
  return (
    <View style={styles.callout}>
      <Text style={styles.calloutIndex}>{index}</Text>
      <View style={styles.calloutLine} />
      <View style={styles.calloutBody}>
        <Text style={styles.calloutTitle}>{title}</Text>
        <Text style={styles.calloutText}>{text}</Text>
      </View>
    </View>
  );
}

export function SacredInput({
  label,
  hint,
  containerStyle,
  inputStyle,
  multiline,
  onFocus,
  onBlur,
  ...props
}: Omit<TextInputProps, 'style'> & {
  label?: string;
  hint?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}) {
  const [focused, setFocused] = React.useState(false);

  return (
    <View style={[styles.field, containerStyle]}>
      {label ? <Text style={[styles.fieldLabel, focused && styles.fieldLabelFocused]}>{label}</Text> : null}
      <View style={[styles.inputShell, focused && styles.inputShellFocused]}>
        <TextInput
          {...props}
          multiline={multiline}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, multiline && styles.inputMultiline, inputStyle]}
          placeholderTextColor={sacredTheme.colors.textDim}
        />
      </View>
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

export function SacredStatus({
  tone = 'info',
  label,
  message
}: {
  tone?: 'info' | 'success' | 'error';
  label?: string;
  message: string;
}) {
  return (
    <View style={[styles.status, tone === 'success' && styles.statusSuccess, tone === 'error' && styles.statusError]}>
      <Text style={[styles.statusLabel, tone === 'success' && styles.statusLabelSuccess, tone === 'error' && styles.statusLabelError]}>
        {label ?? tone.toUpperCase()}
      </Text>
      <View style={[styles.statusLine, tone === 'success' && styles.statusLineSuccess, tone === 'error' && styles.statusLineError]} />
      <Text style={styles.statusMessage}>{message}</Text>
    </View>
  );
}

export function SacredButton({
  label,
  active,
  variant = 'primary',
  style,
  disabled,
  ...props
}: Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  active?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost';
  style?: StyleProp<ViewStyle>;
}) {
  const isDisabled = Boolean(disabled);

  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, selected: Boolean(active) }}
      disabled={isDisabled}
      hitSlop={8}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.button,
            variant === 'primary' && styles.buttonPrimary,
            variant === 'secondary' && styles.buttonSecondary,
            variant === 'ghost' && styles.buttonGhost,
            active && styles.buttonActive,
            pressed && styles.buttonPressed,
            isDisabled && styles.buttonDisabled,
            style
          ]}
        >
          <Text
            style={[
              styles.buttonText,
              variant === 'secondary' && styles.buttonTextSecondary,
              variant === 'ghost' && styles.buttonTextGhost,
              active && styles.buttonTextActive,
              isDisabled && styles.buttonTextDisabled
            ]}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderWidth: 1,
    borderColor: sacredTheme.colors.line,
    backgroundColor: sacredTheme.colors.panel,
    borderRadius: sacredTheme.radius.md,
    padding: 14,
    gap: 10,
    overflow: 'hidden'
  },
  topAccent: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 1,
    backgroundColor: sacredTheme.colors.lineStrong,
    opacity: 0.7
  },
  callout: {
    flexDirection: 'row',
    gap: sacredTheme.spacing.sm,
    alignItems: 'flex-start'
  },
  calloutIndex: {
    color: sacredTheme.colors.primary,
    fontSize: 11,
    letterSpacing: 2,
    width: 20,
    textAlign: 'center',
    marginTop: 2
  },
  calloutLine: {
    width: 22,
    height: 1,
    backgroundColor: sacredTheme.colors.lineStrong,
    marginTop: 10
  },
  calloutBody: {
    flex: 1,
    gap: 4
  },
  calloutTitle: {
    color: sacredTheme.colors.text,
    fontSize: 14,
    fontWeight: '700'
  },
  calloutText: {
    color: sacredTheme.colors.textSoft,
    fontSize: 12,
    lineHeight: 18
  },
  field: {
    gap: 6
  },
  fieldLabel: {
    color: sacredTheme.colors.textDim,
    fontSize: 10,
    letterSpacing: 3,
    textTransform: 'uppercase',
    fontWeight: '700'
  },
  fieldLabelFocused: {
    color: sacredTheme.colors.primary
  },
  fieldHint: {
    color: sacredTheme.colors.textDim,
    fontSize: 12,
    lineHeight: 18
  },
  inputShell: {
    borderWidth: 1,
    borderColor: sacredTheme.colors.lineStrong,
    backgroundColor: sacredTheme.colors.panelStrong,
    borderRadius: sacredTheme.radius.sm,
    overflow: 'hidden'
  },
  inputShellFocused: {
    borderColor: sacredTheme.colors.accent,
    shadowColor: sacredTheme.colors.accent,
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 }
  },
  input: {
    color: sacredTheme.colors.text,
    fontSize: 13,
    paddingHorizontal: 12,
    paddingVertical: 9
  },
  inputMultiline: {
    minHeight: 72,
    textAlignVertical: 'top'
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: sacredTheme.colors.line,
    borderRadius: sacredTheme.radius.md,
    backgroundColor: sacredTheme.colors.panelStrong,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  statusSuccess: {
    borderColor: sacredTheme.colors.lineStrong
  },
  statusError: {
    borderColor: sacredTheme.colors.danger,
    backgroundColor: 'rgba(200,107,107,0.08)'
  },
  statusLabel: {
    color: sacredTheme.colors.primary,
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: '700',
    textTransform: 'uppercase'
  },
  statusLabelSuccess: {
    color: sacredTheme.colors.primary
  },
  statusLabelError: {
    color: sacredTheme.colors.danger
  },
  statusLine: {
    width: 22,
    height: 1,
    backgroundColor: sacredTheme.colors.lineStrong
  },
  statusLineSuccess: {
    backgroundColor: sacredTheme.colors.accent
  },
  statusLineError: {
    backgroundColor: sacredTheme.colors.danger
  },
  statusMessage: {
    flex: 1,
    color: sacredTheme.colors.textSoft,
    fontSize: 12,
    lineHeight: 17
  },
  button: {
    borderWidth: 1,
    borderRadius: sacredTheme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center'
  },
  buttonPrimary: {
    backgroundColor: sacredTheme.colors.backgroundDeep,
    borderColor: sacredTheme.colors.backgroundDeep
  },
  buttonSecondary: {
    backgroundColor: sacredTheme.colors.panelStrong,
    borderColor: sacredTheme.colors.lineStrong
  },
  buttonGhost: {
    backgroundColor: 'transparent',
    borderColor: sacredTheme.colors.line
  },
  buttonActive: {
    borderColor: sacredTheme.colors.accent,
    shadowColor: sacredTheme.colors.accent,
    shadowOpacity: 0.4,
    shadowRadius: 10
  },
  buttonPressed: {
    transform: [{ translateY: 1 }],
    opacity: 0.92
  },
  buttonDisabled: {
    opacity: 0.48
  },
  buttonText: {
    color: sacredTheme.colors.glow,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0
  },
  buttonTextSecondary: {
    color: sacredTheme.colors.text
  },
  buttonTextGhost: {
    color: sacredTheme.colors.textSoft
  },
  buttonTextActive: {
    color: sacredTheme.colors.accent
  },
  buttonTextDisabled: {
    color: sacredTheme.colors.textDim
  }
});
