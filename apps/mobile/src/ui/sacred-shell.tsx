import React from 'react';
import { StyleSheet, Text, View, type ViewProps } from 'react-native';

import { sacredTheme } from './theme';

type SacredShellProps = ViewProps & {
  title: string;
  subtitle?: string;
  badge?: string;
};

export function SacredShell({ title, subtitle, badge, children, style, ...props }: SacredShellProps) {
  return (
    <View style={styles.root} {...props}>
      <View style={styles.gridOverlay} />
      <View style={styles.glowOrb} />
      <View style={styles.centralFrame}>
        <View style={styles.cornerMarkTopLeft} />
        <View style={styles.cornerMarkTopRight} />
        <View style={styles.cornerMarkBottomLeft} />
        <View style={styles.cornerMarkBottomRight} />
        <View style={styles.titleRow}>
          <View style={styles.titleCopy}>
            <Text style={styles.kicker}>LATERANO / BLUEPRINT</Text>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          {badge ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          ) : null}
        </View>
        <View style={[styles.body, style]}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: sacredTheme.colors.background,
    padding: sacredTheme.spacing.xl,
    minHeight: 240,
    position: 'relative',
    overflow: 'hidden'
  },
  gridOverlay: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.45,
    backgroundColor: 'transparent',
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: 'rgba(159,186,211,0.14)',
    borderStyle: 'solid'
  },
  glowOrb: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 180,
    backgroundColor: 'rgba(255,255,255,0.8)',
    top: -32,
    right: -48,
    opacity: 0.72
  },
  centralFrame: {
    borderWidth: 1,
    borderColor: sacredTheme.colors.line,
    borderRadius: sacredTheme.radius.lg,
    backgroundColor: sacredTheme.colors.panel,
    padding: sacredTheme.spacing.lg,
    gap: sacredTheme.spacing.md,
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 }
  },
  cornerMarkTopLeft: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 18,
    height: 18,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: sacredTheme.colors.lineStrong
  },
  cornerMarkTopRight: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 18,
    height: 18,
    borderTopWidth: 1,
    borderRightWidth: 1,
    borderColor: sacredTheme.colors.lineStrong
  },
  cornerMarkBottomLeft: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: 18,
    height: 18,
    borderBottomWidth: 1,
    borderLeftWidth: 1,
    borderColor: sacredTheme.colors.lineStrong
  },
  cornerMarkBottomRight: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 18,
    height: 18,
    borderBottomWidth: 1,
    borderRightWidth: 1,
    borderColor: sacredTheme.colors.lineStrong
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: sacredTheme.spacing.md
  },
  titleCopy: {
    flex: 1,
    gap: 6
  },
  kicker: {
    color: sacredTheme.colors.textDim,
    fontSize: 10,
    letterSpacing: 3,
    textTransform: 'uppercase'
  },
  title: {
    color: sacredTheme.colors.text,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 0.8
  },
  subtitle: {
    color: sacredTheme.colors.textSoft,
    fontSize: 13,
    lineHeight: 19
  },
  badge: {
    borderWidth: 1,
    borderColor: sacredTheme.colors.lineStrong,
    borderRadius: sacredTheme.radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: sacredTheme.colors.panelStrong
  },
  badgeText: {
    color: sacredTheme.colors.primary,
    fontSize: 11,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    fontWeight: '600'
  },
  body: {
    gap: sacredTheme.spacing.md
  }
});
