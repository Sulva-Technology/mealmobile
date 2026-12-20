/** Payment problem queues, as on the web payments page. */
export const QUEUES = [
  { value: 'paid_order_pending', label: 'Paid but order pending' },
  { value: 'pending_over_10_minutes', label: 'Pending over 10 minutes' },
  { value: 'pending_over_30_minutes', label: 'Pending over 30 minutes' },
  { value: 'failed_payments', label: 'Failed payments' },
  { value: 'webhook_failed', label: 'Webhook failed' },
  { value: 'webhook_not_received', label: 'Webhook not received' },
  { value: 'amount_mismatch', label: 'Amount mismatch' },
  { value: 'duplicate_payment_suspicion', label: 'Duplicate payment suspicion' },
  { value: 'refund_stuck', label: 'Refund stuck' },
  { value: 'requires_finance_review', label: 'Requires finance review' },
];
