import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  AppText,
  ErrorState,
  ScreenContainer,
  SectionHeader,
} from '@/components';
import { donutSegments } from '@/features/finance/analyticsState';
import { useTheme } from '@/theme';

const PROBE_DONUT_SIZE = 160;
const PROBE_DONUT_CENTER = PROBE_DONUT_SIZE / 2;
const PROBE_DONUT_RADIUS = 60;
const PROBE_DONUT_STROKE = 18;
const PROBE_DONUT_CIRCUMFERENCE = 2 * Math.PI * PROBE_DONUT_RADIUS;

const PROBE_SEGMENTS = donutSegments(
  [
    { categoryId: 'probe-a', total: 50_000 },
    { categoryId: 'probe-b', total: 30_000 },
    { categoryId: 'probe-c', total: 20_000 },
  ],
  100_000,
);

/**
 * Development-only rendering probe untuk memisahkan masalah:
 * - Probe A: React Native View + flex layout + tinggi bar.
 * - Probe B: react-native-svg Svg + Circle dasar.
 * - Probe C: donut 3 segmen 50/30/20 memakai helper geometri yang sama.
 * Memiliki production guard eksplisit (__DEV__) dan tidak diakses dari UI produksi.
 */
export default function ChartProbeScreen() {
  const router = useRouter();
  const { colors, spacing, radius } = useTheme();
  const [viewSize, setViewSize] = useState('belum terukur');
  const [svgSize, setSvgSize] = useState('belum terukur');
  const [donutSize, setDonutSize] = useState('belum terukur');

  if (!__DEV__) {
    return (
      <ScreenContainer title="Probe grafik" onBack={() => router.back()}>
        <ErrorState
          title="Hanya untuk development"
          message="Probe grafik hanya tersedia pada development build."
        />
      </ScreenContainer>
    );
  }

  const sizeText = (event: { nativeEvent: { layout: { width: number; height: number } } }) =>
    `${Math.round(event.nativeEvent.layout.width)} x ${Math.round(event.nativeEvent.layout.height)} dp`;

  return (
    <ScreenContainer title="Probe grafik" onBack={() => router.back()}>
      <AppText variant="bodySm" color="secondary">
        Probe development untuk memisahkan masalah native SVG, layout React Native, geometri
        chart, dan wiring komponen. Data Probe C adalah data probe tetap, bukan data pengguna.
      </AppText>

      <SectionHeader title="Probe A: React Native View" />
      <View
        testID="probe-a-view"
        onLayout={(event) => setViewSize(sizeText(event))}
        style={{
          width: 200,
          height: 100,
          borderRadius: radius.tag,
          backgroundColor: colors.surfaceMuted,
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'center',
          gap: spacing[3],
        }}
      >
        <View style={{ width: 28, height: 80, backgroundColor: colors.success }} />
        <View style={{ width: 28, height: 40, backgroundColor: colors.primary }} />
      </View>
      <AppText variant="labelSm" color="muted">
        Ukuran terukur: {viewSize}. Expected: dua batang vertikal hijau (80 dp) dan biru (40 dp)
        di atas latar abu.
      </AppText>

      <SectionHeader title="Probe B: Svg Circle" />
      <View
        testID="probe-b-wrapper"
        onLayout={(event) => setSvgSize(sizeText(event))}
        style={{ width: 120, height: 120, alignSelf: 'flex-start' }}
      >
        <Svg width={120} height={120} viewBox="0 0 120 120">
          <Circle
            cx={60}
            cy={60}
            r={40}
            fill="none"
            stroke={colors.primary}
            strokeWidth={12}
          />
        </Svg>
      </View>
      <AppText variant="labelSm" color="muted">
        Ukuran terukur: {svgSize}. Expected: lingkaran biru bergaris tebal, tanpa isi.
      </AppText>

      <SectionHeader title="Probe C: Donut 50/30/20" />
      <View
        testID="probe-c-donut"
        onLayout={(event) => setDonutSize(sizeText(event))}
        style={{
          width: PROBE_DONUT_SIZE,
          height: PROBE_DONUT_SIZE,
          alignSelf: 'center',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Svg
          width={PROBE_DONUT_SIZE}
          height={PROBE_DONUT_SIZE}
          viewBox={`0 0 ${PROBE_DONUT_SIZE} ${PROBE_DONUT_SIZE}`}
        >
          <Circle
            cx={PROBE_DONUT_CENTER}
            cy={PROBE_DONUT_CENTER}
            r={PROBE_DONUT_RADIUS}
            fill="none"
            stroke={colors.progressTrack}
            strokeWidth={PROBE_DONUT_STROKE}
          />
          {PROBE_SEGMENTS.map((segment) => {
            const dash = segment.fraction * PROBE_DONUT_CIRCUMFERENCE;
            const gap = Math.max(0, PROBE_DONUT_CIRCUMFERENCE - dash);
            const dashArray =
              segment.fraction >= 1
                ? `${PROBE_DONUT_CIRCUMFERENCE} ${PROBE_DONUT_CIRCUMFERENCE}`
                : `${dash} ${gap}`;
            return (
              <Circle
                key={segment.categoryId}
                cx={PROBE_DONUT_CENTER}
                cy={PROBE_DONUT_CENTER}
                r={PROBE_DONUT_RADIUS}
                fill="none"
                stroke={colors[segment.colorKey]}
                strokeWidth={PROBE_DONUT_STROKE}
                strokeDasharray={dashArray}
                strokeDashoffset={
                  segment.startFraction > 0
                    ? -segment.startFraction * PROBE_DONUT_CIRCUMFERENCE
                    : undefined
                }
                transform={`rotate(-90 ${PROBE_DONUT_CENTER} ${PROBE_DONUT_CENTER})`}
              />
            );
          })}
        </Svg>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppText variant="labelSm" color="muted" align="center">
            Total
          </AppText>
          <AppText variant="labelMd" align="center">
            Rp100.000
          </AppText>
        </View>
      </View>
      <AppText variant="labelSm" color="muted">
        Ukuran terukur: {donutSize}. Expected: donut tiga segmen 50% / 30% / 20% dengan total
        Rp100.000 di tengah.
      </AppText>
    </ScreenContainer>
  );
}
