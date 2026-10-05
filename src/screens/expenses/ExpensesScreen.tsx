import React, { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { FormModal } from '../../components/FormModal';
import { EmptyState } from '../../components/EmptyState';
import { expenseService } from '../../services/expenseService';
import { useCompanyStore } from '../../store/companyStore';
import { paymentMethods, type PaymentMethod } from '../../db/schema';
import { colors, radius, spacing, typography } from '../../theme';
import type { Expense } from '../../db/repositories/expenseRepository';

const PAYMENT_METHOD_OPTIONS = paymentMethods.map((method) => ({
  label: method.charAt(0).toUpperCase() + method.slice(1),
  value: method,
}));

function formatCurrency(value: number): string {
  return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function ExpensesScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [search, setSearch] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const load = useCallback(() => {
    expenseService.listExpenses(companyId).then(setExpenses);
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const openAdd = () => {
    setCategory('');
    setDescription('');
    setAmount('');
    setPaymentMethod('cash');
    setError(undefined);
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    setError(undefined);
    setSubmitting(true);
    try {
      await expenseService.createExpense(companyId, {
        category,
        description,
        amount: Number(amount),
        paymentMethod,
      });
      setModalVisible(false);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (expense: Expense) => {
    Alert.alert('Delete expense?', expense.description || 'This expense will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await expenseService.deleteExpense(expense.id);
          load();
        },
      },
    ]);
  };

  const visibleExpenses = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return expenses;
    return expenses.filter(
      (item) =>
        (item.description ?? '').toLowerCase().includes(query) || (item.category ?? '').toLowerCase().includes(query),
    );
  }, [expenses, search]);

  return (
    <Screen scroll={false}>
      <Input placeholder="Search expenses" value={search} onChangeText={setSearch} />
      <FlatList
        data={visibleExpenses}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.rowText}>
              <Text style={typography.body}>{item.description || item.category || 'Expense'}</Text>
              <Text style={styles.rowSubtitle}>
                {item.category ? `${item.category} · ` : ''}
                {item.expenseDate.toLocaleDateString()}
              </Text>
            </View>
            <Text style={styles.rowAmount}>{formatCurrency(item.amount)}</Text>
            <Pressable hitSlop={8} onPress={() => handleDelete(item)} style={styles.iconButton}>
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </Pressable>
          </View>
        )}
        ListEmptyComponent={
          expenses.length === 0 ? (
            <EmptyState
              icon="wallet-outline"
              title="No Expenses Yet"
              description="Log a business expense like rent, bills or supplies."
              actionLabel="+ Add Expense"
              onAction={openAdd}
            />
          ) : (
            <Text style={styles.noMatch}>No expenses match your search.</Text>
          )
        }
        ListFooterComponent={expenses.length > 0 ? <Button label="Add Expense" onPress={openAdd} style={styles.addButton} /> : null}
      />

      <FormModal
        visible={modalVisible}
        title="Add Expense"
        onClose={() => setModalVisible(false)}
        onSubmit={handleSubmit}
        submitDisabled={!amount.trim() || Number(amount) <= 0}
        submitting={submitting}
      >
        {error ? <Text style={styles.modalError}>{error}</Text> : null}
        <Input label="Amount" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} autoFocus />
        <Input label="Description" placeholder="e.g. Shop rent" value={description} onChangeText={setDescription} />
        <Input label="Category (optional)" placeholder="e.g. Rent" value={category} onChangeText={setCategory} />
        <Select label="Payment Method" value={paymentMethod} options={PAYMENT_METHOD_OPTIONS} onChange={setPaymentMethod} />
      </FormModal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  noMatch: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  rowText: { flex: 1 },
  rowSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  rowAmount: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
  iconButton: { padding: spacing.xs },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xl },
  addButton: { marginTop: spacing.md },
  modalError: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
});
