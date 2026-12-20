import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { AlertCircle, Calendar, ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react-native';
import { addDaysISO, formatDate, statusTone, titleize, todayISO, type Tone } from '@mealdirect/core';
import { fonts, font, radius, space } from './theme';
import { makeStyles, useTheme } from './ThemeProvider';

// ---- Text --------------------------------------------------------------------

export function Txt({
  children,
  style,
  weight = 'regular',
  muted,
  size = 'md',
  numberOfLines,
  selectable,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  muted?: boolean;
  size?: keyof typeof font;
  numberOfLines?: number;
  selectable?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Text
      numberOfLines={numberOfLines}
      selectable={selectable}
      style={[{ fontFamily: fonts[weight], fontSize: font[size], color: muted ? c.muted : c.ink }, style]}
    >
      {children}
    </Text>
  );
}

/** Space Grotesk heading, like the web's font-space titles. */
export function Heading({ children, size = 'xl', style }: { children: ReactNode; size?: keyof typeof font; style?: StyleProp<TextStyle> }) {
  const { c } = useTheme();
  return <Text style={[{ fontFamily: fonts.display, fontSize: font[size], color: c.ink, letterSpacing: -0.3 }, style]}>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return (
    <Txt size="sm" muted style={style}>
      {children}
    </Txt>
  );
}

/** Kept for older screens: a heading line. */
export function Title({ children }: { children: ReactNode }) {
  return <Heading style={{ marginBottom: space.xs }}>{children}</Heading>;
}

// ---- Layout ------------------------------------------------------------------

export function Screen({
  children,
  refreshing,
  onRefresh,
  padded = true,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  padded?: boolean;
}) {
  const { c } = useTheme();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.canvas }}
      contentContainerStyle={padded ? { padding: space.lg, paddingBottom: space.xxl * 2 } : undefined}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.primaryText} colors={[c.primary]} progressBackgroundColor={c.surface} />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  );
}

/** Page title + subtitle + optional actions, mirroring the web PageHeader. */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <View style={{ marginBottom: space.lg }}>
      <Heading size="xxl">{title}</Heading>
      {subtitle ? <Muted style={{ marginTop: 4 }}>{subtitle}</Muted> : null}
      {actions ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md }}>{actions}</View> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const s = useStyles();
  return <View style={[s.card, style]}>{children}</View>;
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  const s = useStyles();
  return (
    <View style={{ marginBottom: space.lg }}>
      <View style={s.sectionHead}>
        <Text style={s.sectionTitle}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

// ---- Data display ------------------------------------------------------------

export function Badge({ status, label, tone }: { status?: string | null; label?: string; tone?: Tone }) {
  const { c } = useTheme();
  const t = c.tones[tone ?? statusTone(status)];
  return (
    <View style={{ backgroundColor: t.bg, paddingHorizontal: 9, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' }}>
      <Text style={{ color: t.fg, fontFamily: fonts.semibold, fontSize: font.xs }} numberOfLines={1}>
        {label ?? titleize(status)}
      </Text>
    </View>
  );
}

/** Label/value line inside a detail card. */
export function KV({ label, value, mono }: { label: string; value: ReactNode; mono?: boolean }) {
  const s = useStyles();
  return (
    <View style={s.kv}>
      <Text style={s.kvLabel}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text style={[s.kvValue, mono && s.mono]} selectable>
          {value === '' ? '—' : value}
        </Text>
      ) : (
        <View style={{ flexShrink: 1, alignItems: 'flex-end' }}>{value ?? <Text style={s.kvValue}>—</Text>}</View>
      )}
    </View>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: string | number; hint?: string; tone?: Tone }) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <View style={s.stat}>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={[s.statValue, tone ? { color: c.tones[tone].fg } : null]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {hint ? <Text style={s.statHint}>{hint}</Text> : null}
    </View>
  );
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginBottom: space.lg }}>{children}</View>;
}

/** Tappable list row with title, subtitle, meta line, amount and status. */
export function Row({
  title,
  subtitle,
  meta,
  right,
  status,
  badge,
  onPress,
  leading,
}: {
  title: string;
  subtitle?: string;
  meta?: string;
  right?: string;
  status?: string | null;
  badge?: ReactNode;
  onPress?: () => void;
  leading?: ReactNode;
}) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      android_ripple={onPress ? { color: c.primarySoft } : undefined}
      style={({ pressed }) => [s.row, pressed && onPress && Platform.OS !== 'android' ? { backgroundColor: c.surfaceAlt } : null]}
    >
      {leading ? <View style={{ marginRight: space.md }}>{leading}</View> : null}
      <View style={{ flex: 1, marginRight: space.md }}>
        <Text style={s.rowTitle} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={s.rowSub} numberOfLines={2}>{subtitle}</Text> : null}
        {meta ? <Text style={s.rowMeta} numberOfLines={1}>{meta}</Text> : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        {right ? <Text style={s.rowRight}>{right}</Text> : null}
        {status ? <Badge status={status} /> : null}
        {badge}
      </View>
    </Pressable>
  );
}

/** Rows grouped in one rounded card, like the web's tables on phone. */
export function ListCard({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <View style={s.listCard}>{children}</View>;
}

// ---- Buttons -----------------------------------------------------------------

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  style,
  icon,
  small,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  icon?: ReactNode;
  small?: boolean;
}) {
  const { c } = useTheme();
  const v = {
    primary: { bg: c.primary, fg: c.white, border: c.primary },
    secondary: { bg: c.surface, fg: c.ink, border: c.border },
    danger: { bg: c.danger, fg: c.white, border: c.danger },
    ghost: { bg: 'transparent', fg: c.primaryText, border: 'transparent' },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        {
          minHeight: small ? 36 : 46,
          borderRadius: radius.md,
          borderWidth: 1,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 8,
          paddingHorizontal: small ? space.md : space.lg,
          backgroundColor: v.bg,
          borderColor: v.border,
        },
        pressed && !off && { opacity: 0.85 },
        off && { opacity: 0.5 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : icon}
      {!loading ? <Text style={{ color: v.fg, fontFamily: fonts.semibold, fontSize: small ? font.sm : font.md }}>{title}</Text> : null}
    </Pressable>
  );
}

export function ButtonRow({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm }}>{children}</View>;
}

// ---- Inputs ------------------------------------------------------------------

export function TextField({ label, error, style, ...props }: TextInputProps & { label?: string; error?: string }) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <View style={{ marginBottom: space.md }}>
      {label ? <Text style={s.inputLabel}>{label}</Text> : null}
      <TextInput placeholderTextColor={c.muted} style={[s.input, error ? { borderColor: c.danger } : null, style]} {...props} />
      {error ? <Text style={{ color: c.danger, fontSize: font.xs, marginTop: 4, fontFamily: fonts.regular }}>{error}</Text> : null}
    </View>
  );
}

export function SearchField({ value, onChangeText, placeholder }: { value: string; onChangeText: (v: string) => void; placeholder: string }) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <View style={s.search}>
      <Search color={c.muted} size={18} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={s.searchInput}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={10}>
          <X color={c.muted} size={18} />
        </Pressable>
      ) : null}
    </View>
  );
}

function toDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12);
}
function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Date selector pill. Opens the phone's calendar. With `clearable`, an empty
 * value means "all dates".
 */
export function DateField({
  value,
  onChange,
  label,
  clearable,
  emptyLabel = 'All dates',
}: {
  value: string;
  onChange: (iso: string) => void;
  label?: string;
  clearable?: boolean;
  emptyLabel?: string;
}) {
  const s = useStyles();
  const { c } = useTheme();
  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: toDate(value || todayISO()),
        mode: 'date',
        onValueChange: (_e, d) => d && onChange(toISO(d)),
      });
    }
  };
  const text = value ? (value === todayISO() ? `Today · ${formatDate(value)}` : formatDate(value)) : emptyLabel;
  if (Platform.OS === 'web') {
    // Dev previews only.
    return (
      <View style={[s.pill, value ? s.pillActive : null]}>
        <Calendar color={value ? c.white : c.muted} size={15} />
        <TextInput value={value} onChangeText={onChange} placeholder="YYYY-MM-DD" style={[s.pillText, value ? { color: c.white } : null, { minWidth: 90 }]} />
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Pressable onPress={open} style={[s.pill, value ? s.pillActive : null]} accessibilityLabel={label ?? 'Choose date'}>
        <Calendar color={value ? c.white : c.muted} size={15} />
        <Text style={[s.pillText, value ? { color: c.white } : null]}>{label ? `${label}: ${text}` : text}</Text>
      </Pressable>
      {clearable && value ? (
        <Pressable onPress={() => onChange('')} hitSlop={8} style={s.pillClear}>
          <X color={c.muted} size={14} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** HH:MM time picker (opens the phone's clock). */
export function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (hhmm: string) => void }) {
  const s = useStyles();
  const { c } = useTheme();
  const open = () => {
    const [h, m] = (value || '12:00').split(':').map(Number);
    const d = new Date();
    d.setHours(h || 0, m || 0, 0, 0);
    DateTimePickerAndroid.open({
      value: d,
      mode: 'time',
      is24Hour: true,
      onValueChange: (_e, t) => t && onChange(`${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`),
    });
  };
  return (
    <View style={{ marginBottom: space.md }}>
      <Text style={s.inputLabel}>{label}</Text>
      {Platform.OS === 'android' ? (
        <Pressable onPress={open} style={[s.input, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
          <Text style={{ fontFamily: fonts.semibold, fontSize: font.md, color: c.ink }}>{value || 'Pick a time'}</Text>
        </Pressable>
      ) : (
        <TextInput value={value} onChangeText={onChange} placeholder="HH:MM" placeholderTextColor={c.muted} style={s.input} />
      )}
    </View>
  );
}

/** Date pill with previous/next day arrows, for day-by-day screens. */
export function DateStepper({ value, onChange, clearable }: { value: string; onChange: (iso: string) => void; clearable?: boolean }) {
  const s = useStyles();
  const { c } = useTheme();
  const base = value || todayISO();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Pressable accessibilityLabel="Previous day" onPress={() => onChange(addDaysISO(base, -1))} style={s.stepBtn} hitSlop={4}>
        <ChevronLeft color={c.ink} size={17} />
      </Pressable>
      <DateField value={value} onChange={onChange} clearable={clearable} />
      <Pressable accessibilityLabel="Next day" onPress={() => onChange(addDaysISO(base, 1))} style={s.stepBtn} hitSlop={4}>
        <ChevronRight color={c.ink} size={17} />
      </Pressable>
      {value !== todayISO() ? (
        <Pressable onPress={() => onChange(todayISO())} style={s.pill}>
          <Text style={s.pillText}>Today</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export type SelectOption = { value: string; label: string };

/** Filter pill that opens a searchable bottom sheet (the web's FilterSelect). */
export function SelectField({
  label,
  value,
  options,
  onChange,
  allLabel,
}: {
  label: string;
  value: string;
  options: readonly (SelectOption | string)[];
  onChange: (v: string) => void;
  /** Label for the empty value. Omit to force a choice. */
  allLabel?: string;
}) {
  const s = useStyles();
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const opts: SelectOption[] = options.map((o) => (typeof o === 'string' ? { value: o, label: titleize(o) } : o));
  const all = allLabel ? [{ value: '', label: allLabel }, ...opts] : opts;
  const shown = q ? all.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : all;
  const current = opts.find((o) => o.value === value);
  const active = !!value;
  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[s.pill, active ? s.pillActive : null]}>
        <Text style={[s.pillText, active ? { color: c.white } : null]} numberOfLines={1}>
          {active ? `${label}: ${current?.label ?? value}` : allLabel ?? label}
        </Text>
        <ChevronDown color={active ? c.white : c.muted} size={15} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={s.sheet} onPress={() => {}}>
            <View style={s.sheetHandle} />
            <Heading size="lg" style={{ marginBottom: space.md }}>{label}</Heading>
            {all.length > 8 ? <SearchField value={q} onChangeText={setQ} placeholder={`Search ${label.toLowerCase()}`} /> : null}
            <FlatList
              data={shown}
              keyExtractor={(o) => o.value || '__all'}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const sel = item.value === value;
                return (
                  <Pressable
                    onPress={() => {
                      onChange(item.value);
                      setOpen(false);
                      setQ('');
                    }}
                    style={[s.option, sel && { backgroundColor: c.primarySoft }]}
                  >
                    <Text style={[s.optionText, sel && { color: c.primaryText, fontFamily: fonts.semibold }]}>{item.label}</Text>
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

/** Bottom sheet for forms (the web's Modal). */
export function Sheet({
  visible,
  onClose,
  title,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const s = useStyles();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <Pressable style={s.backdrop} onPress={onClose}>
          <Pressable style={[s.sheet, { maxHeight: '90%' }]} onPress={() => {}}>
            <View style={s.sheetHandle} />
            <Heading size="lg" style={{ marginBottom: space.md }}>{title}</Heading>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
              {children}
            </ScrollView>
            {footer ? <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>{footer}</View> : null}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Horizontal row of filter pills. */
export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm, alignItems: 'center' }}>
      {children}
    </ScrollView>
  );
}

/** Single-select chips (kept for short option sets). "" means all. */
export function Chips({ options, value, onChange, allLabel = 'All' }: { options: readonly string[]; value: string; onChange: (v: string) => void; allLabel?: string }) {
  const s = useStyles();
  const { c } = useTheme();
  return (
    <FilterBar>
      {['', ...options].map((o) => {
        const active = o === value;
        return (
          <Pressable key={o || '__all'} onPress={() => onChange(o)} style={[s.pill, active && s.pillActive]}>
            <Text style={[s.pillText, active && { color: c.white }]}>{o ? titleize(o) : allLabel}</Text>
          </Pressable>
        );
      })}
    </FilterBar>
  );
}

/** Two-to-four way segmented switch. */
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const s = useStyles();
  return (
    <View style={s.segment}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[s.segmentItem, active && s.segmentActive]}>
            <Text style={[s.segmentText, active && s.segmentTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ value, onChange, disabled }: { value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={{ width: 46, height: 28, borderRadius: 14, padding: 3, backgroundColor: value ? c.primary : c.border, opacity: disabled ? 0.5 : 1 }}
    >
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: c.white, transform: [{ translateX: value ? 18 : 0 }] }} />
    </Pressable>
  );
}

// ---- States ------------------------------------------------------------------

export function Loading() {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, minHeight: 200, backgroundColor: 'transparent' }}>
      <ActivityIndicator color={c.primaryText} size="large" />
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', padding: space.xl, minHeight: 160 }}>
      <Muted style={{ textAlign: 'center' }}>{text}</Muted>
    </View>
  );
}

export function ErrorView({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { c } = useTheme();
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', padding: space.xl, minHeight: 200, gap: space.md }}>
      <AlertCircle color={c.danger} size={30} />
      <Txt weight="semibold">Could not load data</Txt>
      <Muted style={{ textAlign: 'center' }}>{message}</Muted>
      {onRetry ? <Button title="Retry" variant="secondary" onPress={onRetry} small /> : null}
    </View>
  );
}

// ---- Styles ------------------------------------------------------------------

export const useStyles = makeStyles((c) => ({
  card: {
    backgroundColor: c.surface,
    borderRadius: radius.xl,
    padding: space.lg,
    borderWidth: 1,
    borderColor: c.border,
    marginBottom: space.md,
  },
  listCard: {
    backgroundColor: c.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: c.border,
    overflow: 'hidden',
    marginBottom: space.md,
  },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.sm, paddingHorizontal: 2 },
  sectionTitle: { fontSize: font.xs, fontFamily: fonts.semibold, color: c.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, gap: space.md, borderBottomWidth: 1, borderBottomColor: c.border },
  kvLabel: { fontSize: font.sm, color: c.muted, fontFamily: fonts.regular, flexShrink: 0, maxWidth: '45%' },
  kvValue: { fontSize: font.sm, color: c.ink, fontFamily: fonts.semibold, textAlign: 'right', flexShrink: 1 },
  mono: { fontFamily: 'monospace' },
  stat: {
    flexBasis: '46%',
    flexGrow: 1,
    backgroundColor: c.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    borderWidth: 1,
    borderColor: c.border,
  },
  statLabel: { fontSize: font.sm, color: c.muted, fontFamily: fonts.medium },
  statValue: { fontSize: font.xxl, fontFamily: fonts.display, color: c.ink, marginTop: 4 },
  statHint: { fontSize: font.xs, color: c.muted, fontFamily: fonts.regular, marginTop: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: 13,
    backgroundColor: c.surface,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  rowTitle: { fontSize: font.md, fontFamily: fonts.semibold, color: c.ink },
  rowSub: { fontSize: font.sm, fontFamily: fonts.regular, color: c.ink, marginTop: 2 },
  rowMeta: { fontSize: font.xs, fontFamily: fonts.regular, color: c.muted, marginTop: 3 },
  rowRight: { fontSize: font.md, fontFamily: fonts.display, color: c.ink },
  inputLabel: { fontSize: font.sm, fontFamily: fonts.semibold, color: c.ink, marginBottom: 6 },
  input: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: 11,
    fontSize: font.md,
    fontFamily: fonts.regular,
    color: c.ink,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    marginBottom: space.sm,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: font.md, fontFamily: fonts.regular, color: c.ink },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
    maxWidth: 260,
  },
  pillActive: { backgroundColor: c.primary, borderColor: c.primary },
  pillText: { fontSize: font.sm, color: c.ink, fontFamily: fonts.semibold },
  stepBtn: { width: 34, height: 34, borderRadius: radius.pill, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  pillClear: { padding: 6, borderRadius: radius.pill, backgroundColor: c.surfaceAlt },
  backdrop: { flex: 1, backgroundColor: c.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: c.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space.lg,
    paddingBottom: space.xxl,
    maxHeight: '75%',
  },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, marginBottom: space.md },
  option: { paddingVertical: 13, paddingHorizontal: space.md, borderRadius: radius.md },
  optionText: { fontSize: font.md, fontFamily: fonts.regular, color: c.ink },
  segment: { flexDirection: 'row', backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 3, marginBottom: space.md },
  segmentItem: { flex: 1, paddingVertical: 8, borderRadius: radius.sm, alignItems: 'center' },
  segmentActive: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
  segmentText: { fontSize: font.sm, fontFamily: fonts.medium, color: c.muted },
  segmentTextActive: { color: c.ink, fontFamily: fonts.semibold },
}));
