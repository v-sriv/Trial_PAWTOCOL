import { useQuery } from '@tanstack/react-query'
import { CreditCard, Receipt } from 'lucide-react'
import { api } from '../../api/client'
import { Alert, Button, LoadingSkeleton, Modal } from '../../components/ui'
import { InvoiceStatusBadge } from '../../components/ui/StatusBadges'
import { formatDate, formatDateTime, formatPaise } from '../../lib/format'

export function InvoiceDetailModal({
  invoiceId,
  onClose,
  canRecordPayment = false,
  onRecordPaymentClick,
}: {
  invoiceId: string | null
  onClose: () => void
  canRecordPayment?: boolean
  onRecordPaymentClick?: (invoiceId: string) => void
}) {
  const query = useQuery({
    queryKey: ['invoice', invoiceId],
    queryFn: () => api.getInvoice(invoiceId!),
    enabled: Boolean(invoiceId),
  })

  const invoice = query.data

  return (
    <Modal
      open={Boolean(invoiceId)}
      onClose={onClose}
      title={invoice ? `Invoice ${invoice.invoice_number}` : 'Invoice Details'}
      subtitle={invoice?.due_at ? `Due ${formatDate(invoice.due_at)}` : 'Server-calculated totals'}
      maxWidth="max-w-2xl"
    >
      {query.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : query.isError || !invoice ? (
        <Alert tone="danger" title="Unable to load invoice">
          Could not fetch invoice breakdown. Please try again.
        </Alert>
      ) : (
        <div className="space-y-6">
          {/* Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EFE9E0] bg-[#FAF8F5] p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F2F0] text-[#0F5C52]">
                <Receipt className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#1E1B18]">{invoice.invoice_number}</span>
                  <InvoiceStatusBadge status={invoice.status} />
                </div>
                <p className="text-xs text-[#615950]">
                  Booking Ref: <span className="font-mono">{invoice.booking_id.slice(0, 8)}</span>
                </p>
              </div>
            </div>

            {canRecordPayment && invoice.outstanding_paise > 0 && onRecordPaymentClick && (
              <Button size="sm" onClick={() => onRecordPaymentClick(invoice.id)}>
                <CreditCard className="h-4 w-4" />
                Record Payment
              </Button>
            )}
          </div>

          {/* Line Items */}
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#615950]">
              Itemized Charges (Price Snapshots)
            </h3>
            <div className="overflow-hidden rounded-xl border border-[#EFE9E0]">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FAF8F5] text-xs text-[#615950]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Description</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Qty</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Unit</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9E0]">
                  {invoice.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2.5">
                        <span className="font-medium text-[#1E1B18]">{item.description}</span>
                        <span className="ml-2 text-[11px] text-[#8E857B]">{item.item_type}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#615950]">
                        {item.quantity}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#615950]">
                        {formatPaise(item.unit_price_paise)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-[#1E1B18]">
                        {formatPaise(item.line_total_paise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals Breakdown */}
          <div className="ml-auto max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between text-[#615950]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatPaise(invoice.subtotal_paise)}</span>
            </div>
            {invoice.discount_paise > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span className="tabular-nums">-{formatPaise(invoice.discount_paise)}</span>
              </div>
            )}
            {invoice.tax_paise > 0 && (
              <div className="flex justify-between text-[#615950]">
                <span>Tax</span>
                <span className="tabular-nums">{formatPaise(invoice.tax_paise)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-[#EFE9E0] pt-2 font-bold text-[#1E1B18]">
              <span>Total Due</span>
              <span className="tabular-nums">{formatPaise(invoice.total_paise)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Amount Paid</span>
              <span className="tabular-nums">{formatPaise(invoice.amount_paid_paise)}</span>
            </div>
            <div className="flex justify-between border-t border-[#EFE9E0] pt-2 text-base font-extrabold text-[#0F5C52]">
              <span>Outstanding Balance</span>
              <span className="tabular-nums">{formatPaise(invoice.outstanding_paise)}</span>
            </div>
          </div>

          {/* Payment History */}
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#615950]">
              Recorded Payments ({invoice.payments.length})
            </h3>
            {invoice.payments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#DDD4C8] p-4 text-center text-xs text-[#7D7469]">
                No payments recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {invoice.payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EFE9E0] px-4 py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-semibold text-[#1E1B18]">{p.method}</span>
                      {p.reference && (
                        <span className="ml-2 font-mono text-xs text-[#615950]">{p.reference}</span>
                      )}
                      <p className="text-xs text-[#7D7469]">{formatDateTime(p.received_at)}</p>
                    </div>
                    <span className="tabular-nums font-bold text-emerald-700">
                      +{formatPaise(p.amount_paise)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
