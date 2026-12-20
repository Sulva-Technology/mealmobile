import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { formatDate, formatKobo } from '@mealdirect/core';
import { SETTLEMENT_STATUSES, type SettlementListItem } from '@mealdirect/core/admin';
import { Button, DateField, Row, SelectField, space, useTheme } from '@mealdirect/ui';
import { View } from 'react-native';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';

export default function Settlements() {
  const api = useAdminApi();
  const router = useRouter();
  const { scopeCampusId, campusName, can } = useAdmin();
  const { c } = useTheme();
  const [date, setDate] = useState('');
  const [type, setType] = useState('');
  return (
    <ListPage title="Settlements">
      <FilteredList<SettlementListItem>
        baseKey="settlements"
        fetch={(q) => api.getSettlements(q)}
        params={{ campusId: scopeCampusId ?? undefined, date: date || undefined, beneficiaryType: type || undefined }}
        statuses={SETTLEMENT_STATUSES}
        emptyText="No settlements match."
        keyExtractor={(s) => s.id}
        top={
          can('settlement.write') ? (
            <View style={{ paddingHorizontal: space.lg, marginBottom: space.md }}>
              <Button title="Generate settlement" icon={<Plus color={c.white} size={18} />} onPress={() => router.push('/settlements/generate')} />
            </View>
          ) : undefined
        }
        filters={
          <>
            <DateField value={date} onChange={setDate} clearable />
            <SelectField label="Beneficiary" value={type} options={['vendor', 'rider']} onChange={setType} allLabel="All beneficiaries" />
          </>
        }
        renderItem={(s) => (
          <Row
            title={s.vendorId ? 'Vendor settlement' : 'Rider settlement'}
            subtitle={`${formatDate(s.settlementDate)} · ${campusName(s.campusId)}`}
            meta={s.externalReference ? `Ref ${s.externalReference}` : undefined}
            right={formatKobo(s.payableKobo)}
            status={s.status}
            onPress={() => router.push(`/settlements/${s.id}`)}
          />
        )}
      />
    </ListPage>
  );
}
