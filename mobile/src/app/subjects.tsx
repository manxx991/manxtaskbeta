import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import {
  AppButton,
  AppCard,
  AppText,
  EmptyState,
  IconButton,
  ScreenContainer,
  SectionHeader,
  StatusTag,
} from '@/components';
import {
  activeSubjectList,
  archivedSubjectList,
  subjectTerms,
} from '@/features/subjects/subjectState';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import type { Subject } from '@manxtask/core/types';

function SubjectItem({
  subject,
  teacherFallback,
  onPress,
}: {
  subject: Subject;
  teacherFallback: string;
  onPress: () => void;
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${subject.name}${subject.archivedAt ? ', diarsipkan' : ''}, buka detail`}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 56,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing[3],
          paddingHorizontal: spacing[4],
          paddingVertical: spacing[3],
          backgroundColor: pressed ? colors.surfaceMuted : 'transparent',
        },
      ]}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: subject.archivedAt ? colors.surfaceMuted : colors.primaryContainer,
        }}
      >
        <Ionicons
          name="book-outline"
          size={20}
          color={subject.archivedAt ? colors.textMuted : colors.primary}
        />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: spacing[2],
          }}
        >
          <AppText variant="bodyMd">{subject.name}</AppText>
          {subject.isDemo ? <StatusTag label="Contoh" /> : null}
          {subject.archivedAt ? <StatusTag label="Arsip" tone="warning" /> : null}
        </View>
        <AppText variant="bodySm" color="muted">
          {subject.instructorName || teacherFallback}
        </AppText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export default function SubjectsScreen() {
  const router = useRouter();
  const { state, user } = useNativeStore();
  const { spacing, colors } = useTheme();
  const terms = subjectTerms(user?.studentType);
  const active = activeSubjectList(state);
  const archived = archivedSubjectList(state);
  const teacherFallback = `${terms.teacherLabel} belum diisi`;

  return (
    <ScreenContainer
      title={terms.term}
      onBack={() => router.back()}
      headerRight={
        <IconButton
          iconName="add"
          accessibilityLabel={`Tambah ${terms.noun}`}
          onPress={() => router.push('/subjectForm')}
        />
      }
    >
      {active.length === 0 && archived.length === 0 ? (
        <AppCard>
          <EmptyState
            title={`Belum ada ${terms.noun}`}
            message={`Tambah ${terms.noun} agar dapat dipakai pada tugas dan jadwal.`}
          />
          <AppButton
            label={`Tambah ${terms.noun}`}
            variant="primary"
            fullWidth
            onPress={() => router.push('/subjectForm')}
          />
        </AppCard>
      ) : (
        <>
          <View style={{ gap: spacing[3] }}>
            <SectionHeader title={`${terms.term} aktif`} />
            {active.length === 0 ? (
              <AppCard>
                <AppText variant="bodySm" color="secondary">
                  Tidak ada {terms.noun} aktif.
                </AppText>
              </AppCard>
            ) : (
              <AppCard padded={false}>
                {active.map((subject, index) => (
                  <View
                    key={subject.id}
                    style={{
                      borderTopWidth: index === 0 ? 0 : 1,
                      borderTopColor: colors.borderSubtle,
                    }}
                  >
                    <SubjectItem
                      subject={subject}
                      teacherFallback={teacherFallback}
                      onPress={() => router.push(`/subjectForm?id=${encodeURIComponent(subject.id)}`)}
                    />
                  </View>
                ))}
              </AppCard>
            )}
          </View>

          {archived.length > 0 ? (
            <View style={{ gap: spacing[3] }}>
              <SectionHeader title={`Diarsipkan (${archived.length})`} />
              <AppCard padded={false}>
                {archived.map((subject, index) => (
                  <View
                    key={subject.id}
                    style={{
                      borderTopWidth: index === 0 ? 0 : 1,
                      borderTopColor: colors.borderSubtle,
                    }}
                  >
                    <SubjectItem
                      subject={subject}
                      teacherFallback={teacherFallback}
                      onPress={() => router.push(`/subjectForm?id=${encodeURIComponent(subject.id)}`)}
                    />
                  </View>
                ))}
              </AppCard>
            </View>
          ) : null}
        </>
      )}
    </ScreenContainer>
  );
}
