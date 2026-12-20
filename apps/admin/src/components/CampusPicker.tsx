import { SelectField } from '@mealdirect/ui';
import { useAdmin } from '@/lib/admin';

/** Campus scope pill. Super admins switch campus; others see their own campus. */
export function CampusPicker() {
  const { isSuperAdmin, campuses, scopeCampusId, setScopeCampusId, campusName, session } = useAdmin();
  if (!isSuperAdmin) {
    if (!session?.campusId) return null;
    return <SelectField label="Campus" value={session.campusId} options={[{ value: session.campusId, label: campusName(session.campusId) }]} onChange={() => {}} />;
  }
  return (
    <SelectField
      label="Campus"
      value={scopeCampusId ?? ''}
      allLabel="All campuses"
      options={campuses.map((x) => ({ value: x.id, label: x.name }))}
      onChange={(v) => setScopeCampusId(v || null)}
    />
  );
}
