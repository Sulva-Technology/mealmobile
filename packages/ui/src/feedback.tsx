import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Text, TextInput, View } from 'react-native';
import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { ApiError } from '@mealdirect/core';
import { Button } from './components';
import { fonts, font, radius, space } from './theme';
import { makeStyles, useTheme } from './ThemeProvider';

// ---- Toast ------------------------------------------------------------------

type ToastKind = 'success' | 'error';
type ToastState = { id: number; kind: ToastKind; text: string } | null;
const ToastCtx = createContext<{ show: (kind: ToastKind, text: string) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const { c } = useTheme();
  const [toast, setToast] = useState<ToastState>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((kind: ToastKind, text: string) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), kind, text });
    timer.current = setTimeout(() => setToast(null), 3200);
  }, []);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return (
    <ToastCtx.Provider value={{ show }}>
      {children}
      {toast ? (
        <View pointerEvents="none" style={[t.toast, { backgroundColor: toast.kind === 'success' ? c.primaryStrong : c.danger }]}>
          <Text style={t.toastText}>{toast.text}</Text>
        </View>
      ) : null}
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return {
    success: (text: string) => ctx.show('success', text),
    error: (text: string) => ctx.show('error', text),
  };
}

// ---- Mutations ---------------------------------------------------------------

/**
 * Runs an action, toasts the outcome and refetches the given queries. Never
 * optimistic for money or status: lists and details refetch from the server.
 * A ref guard drops double taps while the request is in flight.
 */
export function useAction<TData, TArgs = void>(
  fn: (args: TArgs) => Promise<TData>,
  opts: { invalidate?: QueryKey[]; success?: string; onSuccess?: (d: TData) => void } = {},
) {
  const qc = useQueryClient();
  const toast = useToast();
  const inFlight = useRef(false);
  const mutation = useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      if (opts.success) toast.success(opts.success);
      opts.invalidate?.forEach((k) => qc.invalidateQueries({ queryKey: k }));
      opts.onSuccess?.(data);
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Action failed.');
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });
  const run = (args: TArgs) => {
    if (inFlight.current) return;
    inFlight.current = true;
    mutation.mutate(args);
  };
  return { run, isPending: mutation.isPending };
}

export function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

// ---- Prompt ------------------------------------------------------------------

export type PromptRequest = {
  title: string;
  message?: string;
  placeholder?: string;
  confirmLabel?: string;
  /** Require non-empty text (reasons, notes). */
  required?: boolean;
  /** No text box: a plain "are you sure" confirmation. */
  noInput?: boolean;
  danger?: boolean;
  keyboardType?: 'default' | 'numeric';
  initialValue?: string;
  onConfirm: (text: string) => void;
};

const PromptCtx = createContext<((req: PromptRequest) => void) | null>(null);

/** Cross-platform replacement for Alert.prompt (which is iOS-only). */
export function PromptProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const { c } = useTheme();
  const [req, setReq] = useState<PromptRequest | null>(null);
  const [text, setText] = useState('');
  const open = useCallback((r: PromptRequest) => {
    setText(r.initialValue ?? '');
    setReq(r);
  }, []);
  const close = () => setReq(null);
  const confirm = () => {
    if (!req) return;
    if (req.required && !req.noInput && !text.trim()) return;
    const r = req;
    close();
    r.onConfirm(text.trim());
  };
  return (
    <PromptCtx.Provider value={open}>
      {children}
      <Modal visible={!!req} transparent animationType="fade" onRequestClose={close}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={t.backdrop}>
          <View style={t.sheet}>
            <Text style={t.title}>{req?.title}</Text>
            {req?.message ? <Text style={t.message}>{req.message}</Text> : null}
            {req && !req.noInput ? (
              <TextInput
                autoFocus
                multiline={req.keyboardType !== 'numeric'}
                value={text}
                onChangeText={setText}
                placeholder={req.placeholder}
                placeholderTextColor={c.muted}
                keyboardType={req.keyboardType ?? 'default'}
                style={t.input}
              />
            ) : null}
            <View style={t.actions}>
              <Button title="Cancel" variant="secondary" onPress={close} style={{ flex: 1 }} />
              <Button
                title={req?.confirmLabel ?? 'Confirm'}
                variant={req?.danger ? 'danger' : 'primary'}
                onPress={confirm}
                disabled={!!req?.required && !req?.noInput && !text.trim()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </PromptCtx.Provider>
  );
}

export function usePrompt() {
  const open = useContext(PromptCtx);
  if (!open) throw new Error('usePrompt must be used within PromptProvider');
  return open;
}

const useT = makeStyles((c) => ({
  toast: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    bottom: 90,
    borderRadius: radius.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    elevation: 6,
  },
  toastText: { color: c.white, fontSize: font.sm, fontFamily: fonts.semibold },
  backdrop: { flex: 1, backgroundColor: c.overlay, justifyContent: 'center', padding: space.lg },
  sheet: { backgroundColor: c.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: c.border, padding: space.lg },
  title: { fontSize: font.lg, fontFamily: fonts.display, color: c.ink, marginBottom: space.xs },
  message: { fontSize: font.sm, fontFamily: fonts.regular, color: c.muted, marginBottom: space.md, lineHeight: 20 },
  input: {
    minHeight: 48,
    maxHeight: 140,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.canvas,
    fontFamily: fonts.regular,
    borderRadius: radius.md,
    padding: space.md,
    fontSize: font.md,
    color: c.ink,
    textAlignVertical: 'top',
    marginBottom: space.md,
  },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
}));
