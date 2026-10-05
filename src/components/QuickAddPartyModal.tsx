import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { FormModal } from './FormModal';
import { Input } from './Input';
import { partyService } from '../services/partyService';
import type { Party } from '../db/repositories/partyRepository';
import type { PartyType } from '../db/schema';
import { colors, spacing, typography } from '../theme';

interface QuickAddPartyModalProps {
  visible: boolean;
  companyId: number;
  type: PartyType;
  title: string;
  onClose: () => void;
  onCreated: (party: Party) => void;
}

export function QuickAddPartyModal({ visible, companyId, type, title, onClose, onCreated }: QuickAddPartyModalProps) {
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const handleClose = () => {
    setName('');
    setMobile('');
    setError(undefined);
    onClose();
  };

  const handleSubmit = async () => {
    setError(undefined);
    setSubmitting(true);
    try {
      const party = await partyService.createParty(companyId, {
        name,
        type,
        mobile,
        address: null,
        gstNumber: null,
        openingBalance: 0,
        openingBalanceType: 'receivable',
      });
      setName('');
      setMobile('');
      onCreated(party);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormModal visible={visible} title={title} onClose={handleClose} onSubmit={handleSubmit} submitDisabled={!name.trim()} submitting={submitting}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Input label="Name" placeholder="e.g. Rahul" value={name} onChangeText={setName} autoFocus />
      <Input label="Mobile (optional)" keyboardType="phone-pad" value={mobile} onChangeText={setMobile} />
    </FormModal>
  );
}

const styles = StyleSheet.create({
  error: { ...typography.caption, color: colors.danger, marginBottom: spacing.sm },
});
