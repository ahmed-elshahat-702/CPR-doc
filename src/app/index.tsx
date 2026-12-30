import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { strings } from '@/ui/strings.ar';
import { colors, fontNames, layout, radius } from '@/ui/theme';

export default function IndexScreen() {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={styles.appName}>{strings.app.name}</Text>
          <Text style={styles.title}>{strings.setup.title}</Text>
          <Text style={styles.hint}>{strings.setup.hint}</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>{strings.setup.totalTime}</Text>
            <Text style={styles.timer}>{strings.setup.timerSample}</Text>
          </View>

          <View style={styles.divider} />

          <Text style={styles.boldSample}>{strings.setup.boldSample}</Text>
          <Text style={styles.semiBoldSample}>{strings.setup.semiBoldSample}</Text>
          <Text style={styles.regularSample}>{strings.setup.regularSample}</Text>
        </View>

        <View style={styles.swatches} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={[styles.swatch, { backgroundColor: colors.danger }]} />
          <View style={[styles.swatch, { backgroundColor: colors.due }]} />
          <View style={[styles.swatch, { backgroundColor: colors.success }]} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 28,
    gap: 14,
  },
  header: {
    gap: 8,
  },
  appName: {
    color: colors.muted,
    fontFamily: fontNames.semiBold,
    fontSize: 16,
    textAlign: 'right',
  },
  title: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 30,
    textAlign: 'right',
  },
  hint: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'right',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 16,
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  label: {
    color: colors.text,
    fontFamily: fontNames.regular,
    fontSize: 18,
    textAlign: 'right',
  },
  timer: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 32,
    fontVariant: ['tabular-nums'],
    writingDirection: 'ltr',
  },
  divider: {
    height: 1,
    backgroundColor: colors.button,
    marginVertical: 4,
  },
  boldSample: {
    color: colors.text,
    fontFamily: fontNames.bold,
    fontSize: 24,
    textAlign: 'right',
  },
  semiBoldSample: {
    color: colors.text,
    fontFamily: fontNames.semiBold,
    fontSize: 18,
    textAlign: 'right',
  },
  regularSample: {
    color: colors.muted,
    fontFamily: fontNames.regular,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'right',
  },
  swatches: {
    flexDirection: 'row',
    gap: layout.gap,
    marginTop: 'auto',
  },
  swatch: {
    flex: 1,
    height: 12,
    borderRadius: radius.button,
  },
});
