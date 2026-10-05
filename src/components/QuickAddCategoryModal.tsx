import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { FormModal } from './FormModal';
import { Input } from './Input';
import { categoryService } from '../services/categoryService';
import type { Category } from '../db/repositories/categoryRepository';
import { colors, spacing, typography } from '../theme';

interface QuickAddCategoryModalProps {
  visible: boolean;
  companyId: number;
  onClose: () => void;
  onCreated: (category: Category) => void;
}

export function QuickAddCategoryModal({ visible, companyId, onClose, onCreated }: QuickAddCategoryModalProps) {
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const handleClose = () => {
    setName('');
    setError(undefined);
    onClose();
  };

  const handleSubmit = async () => {
    setError(undefined);
    setSubmitting(true);
    try {
      const category = await categoryService.createCategory(companyId, name);
      setName('');
      onCreated(category);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      visible={visible}
      title="Add Category"
      onClose={handleClose}
      onSubmit={handleSubmit}
      submitDisabled={!name.trim()}
      submitting={submitting}
    >
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Input label="Category name" placeholder="e.g. Chargers" value={name} onChangeText={setName} autoFocus />
    </FormModal>
  );
}

const styles = StyleSheet.create({
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.sm },
});
