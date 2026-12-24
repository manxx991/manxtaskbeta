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
  CATEGORY_TYPE_OPTIONS,
  activeCategoriesByType,
  archivedCategoriesByType,
  categoryTypeLabel,
  categoryUsageCount,
} from '@/features/categories/categoryState';
import { useNativeStore } from '@/store/NativeStoreProvider';
import { useTheme } from '@/theme';
import type { Category, TransactionType } from '@manxtask/core/types';

function CategoryRow({
  category,
  usage,
  onPress,
}: {
  category: Category;
  usage: number;
  onPress: () => void;
}) {
  const { colors, spacing, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${category.name}${category.archivedAt ? ', diarsipkan' : ''}, buka detail`}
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
          backgroundColor: category.archivedAt ? colors.surfaceMuted : colors.primaryContainer,
        }}
      >
        <Ionicons
          name={category.transactionType === 'income' ? 'arrow-down-outline' : 'arrow-up-outline'}
          size={20}
          color={category.archivedAt ? colors.textMuted : colors.primary}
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
          <AppText variant="bodyMd">{category.name}</AppText>
          {category.isDemo ? <StatusTag label="Contoh" /> : null}
          {category.archivedAt ? <StatusTag label="Arsip" tone="warning" /> : null}
        </View>
        <AppText variant="bodySm" color="muted">
          {categoryTypeLabel(category.transactionType)} • {usage} transaksi
        </AppText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export default function CategoriesScreen() {
  const router = useRouter();
  const { state } = useNativeStore();
  const { colors, spacing } = useTheme();

  const archivedAll: Category[] = CATEGORY_TYPE_OPTIONS.flatMap((option) =>
    archivedCategoriesByType(state, option.value as TransactionType),
  );

  return (
    <ScreenContainer
      title="Kelola kategori"
      onBack={() => router.back()}
      headerRight={
        <IconButton
          iconName="add"
          accessibilityLabel="Tambah kategori"
          onPress={() => router.push('/categoryForm')}
        />
      }
    >
      <AppText variant="bodySm" color="secondary">
        Kategori yang masih dipakai transaksi diarsipkan, bukan dihapus, agar riwayat tetap utuh.
      </AppText>

      {CATEGORY_TYPE_OPTIONS.map((typeOption) => {
        const active = activeCategoriesByType(state, typeOption.value);
        return (
          <View key={typeOption.value} style={{ gap: spacing[3] }}>
            <SectionHeader title={typeOption.label} />
            {active.length === 0 ? (
              <AppCard>
                <EmptyState
                  title={`Belum ada kategori ${typeOption.label.toLowerCase()}`}
                  message="Tambah kategori agar dapat dipilih pada transaksi."
                />
              </AppCard>
            ) : (
              <AppCard padded={false}>
                {active.map((category, index) => (
                  <View
                    key={category.id}
                    style={{
                      borderTopWidth: index === 0 ? 0 : 1,
                      borderTopColor: colors.borderSubtle,
                    }}
                  >
                    <CategoryRow
                      category={category}
                      usage={categoryUsageCount(state, category.id)}
                      onPress={() =>
                        router.push(`/categoryForm?id=${encodeURIComponent(category.id)}`)
                      }
                    />
                  </View>
                ))}
              </AppCard>
            )}
          </View>
        );
      })}

      {archivedAll.length > 0 ? (
        <View style={{ gap: spacing[3] }}>
          <SectionHeader title={`Diarsipkan (${archivedAll.length})`} />
          <AppCard padded={false}>
            {archivedAll.map((category, index) => (
              <View
                key={category.id}
                style={{
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: colors.borderSubtle,
                }}
              >
                <CategoryRow
                  category={category}
                  usage={categoryUsageCount(state, category.id)}
                  onPress={() => router.push(`/categoryForm?id=${encodeURIComponent(category.id)}`)}
                />
              </View>
            ))}
          </AppCard>
        </View>
      ) : null}

      <AppButton
        label="Tambah kategori"
        variant="primary"
        fullWidth
        onPress={() => router.push('/categoryForm')}
      />
    </ScreenContainer>
  );
}
