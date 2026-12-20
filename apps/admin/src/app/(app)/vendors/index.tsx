import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { VENDOR_STATUSES, type VendorListItem } from '@mealdirect/core/admin';
import { Button, Row, space, useTheme } from '@mealdirect/ui';
import { useAdmin, useAdminApi } from '@/lib/admin';
import { FilteredList } from '@/components/FilteredList';
import { ListPage } from '@/components/Detail';

export default function Vendors() {
  const api = useAdminApi();
  const router = useRouter();
  const { scopeCampusId, campusName, can } = useAdmin();
  const { c } = useTheme();
  return (
    <ListPage title="Vendors">
      <FilteredList<VendorListItem>
        baseKey="vendors"
        fetch={(q) => api.getVendors(q)}
        params={{ campusId: scopeCampusId ?? undefined }}
        statuses={VENDOR_STATUSES}
        searchPlaceholder="Search vendors…"
        emptyText="No vendors match."
        keyExtractor={(v) => v.id}
        top={
          can('vendor.approve') ? (
            <View style={{ paddingHorizontal: space.lg, marginBottom: space.md }}>
              <Button title="Onboard vendor" icon={<Plus color={c.white} size={18} />} onPress={() => router.push('/vendors/new')} />
            </View>
          ) : undefined
        }
        renderItem={(v) => (
          <Row
            title={v.displayName}
            subtitle={v.legalName}
            meta={`${campusName(v.campusId)}${v.phone ? ` · ${v.phone}` : ''}${v.active ? '' : ' · inactive'}`}
            status={v.status}
            onPress={() => router.push(`/vendors/${v.id}`)}
          />
        )}
      />
    </ListPage>
  );
}
