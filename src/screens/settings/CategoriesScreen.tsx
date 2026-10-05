import React, { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { FormModal } from '../../components/FormModal';
import { EmptyState } from '../../components/EmptyState';
import { categoryService } from '../../services/categoryService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { Category } from '../../db/repositories/categoryRepository';

export function CategoriesScreen() {
  const activeCompanyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(() => {
    categoryService.listCategories(activeCompanyId).then(setCategories);
  }, [activeCompanyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const openAdd = () => {
    setEditing(null);
    setName('');
    setError(undefined);
    setModalVisible(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setName(category.name);
    setError(undefined);
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    setError(undefined);
    setSubmitting(true);
    try {
      if (editing) {
        await categoryService.renameCategory(editing.id, name);
      } else {
        await categoryService.createCategory(activeCompanyId, name);
      }
      setModalVisible(false);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (category: Category) => {
    Alert.alert('Delete category?', `"${category.name}" will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await categoryService.deleteCategory(category.id);
            load();
          } catch (e) {
            Alert.alert('Could not delete', e instanceof Error ? e.message : 'Something went wrong');
          }
        },
      },
    ]);
  };

  const visibleCategories = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return categories;
    return categories.filter((c) => c.name.toLowerCase().includes(query));
  }, [categories, search]);

  return (
    <Screen scroll={false}>
      <Input placeholder="Search categories" value={search} onChangeText={setSearch} />
      <FlatList
        data={visibleCategories}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={[typography.body, styles.rowLabel]}>{item.name}</Text>
            <Pressable hitSlop={8} onPress={() => openEdit(item)} style={styles.iconButton}>
              <Ionicons name="pencil-outline" size={18} color={colors.textSecondary} />
            </Pressable>
            <Pressable hitSlop={8} onPress={() => handleDelete(item)} style={styles.iconButton}>
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </Pressable>
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="folder-outline"
            title="No Categories Yet"
            description="Group your items into categories to organize your inventory."
            actionLabel="+ Add Category"
            onAction={openAdd}
          />
        }
        ListFooterComponent={categories.length > 0 ? <Button label="Add Category" onPress={openAdd} style={styles.addButton} /> : null}
      />

      <FormModal
        visible={modalVisible}
        title={editing ? 'Rename Category' : 'Add Category'}
        onClose={() => setModalVisible(false)}
        onSubmit={handleSubmit}
        submitDisabled={!name.trim()}
        submitting={submitting}
      >
        <Input label="Category name" placeholder="e.g. Smartphones" value={name} onChangeText={setName} error={error} autoFocus />
      </FormModal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  rowLabel: { flex: 1, color: colors.textPrimary },
  iconButton: { padding: spacing.xs, marginLeft: spacing.xs },
  addButton: { marginTop: spacing.md },
});
