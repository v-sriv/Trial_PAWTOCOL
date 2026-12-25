import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CreditCard, Eye, Receipt } from 'lucide-react'
import { api } from '../../api/client'
import type { InvoiceStatus } from '../../api/types'
import {
  Alert,
  Button,
  Card,
  EmptyState,
  LoadingSkeleton,
  PageHeader,
  Pagination,
  Select,
} from '../../components/ui'
import { InvoiceStatusBadge } from '../../components/ui/StatusBadges'
import { InvoiceDetailModal } from '../../features/billing/InvoiceDetailModal'
import { RecordPaymentModal } from '../../features/billing/RecordPaymentModal'
import { formatDate, formatPaise } from '../../lib/format'

/**
 * Shared Invoices & Payment Recording view for STAFF (operationally relevant invoices)
 * and ADMIN (all business invoices).
 */
export function OperationalInvoicesPage({ scope = 'staff' }: { scope?: 'staff' | 'admin' }) {
  const [status, setStatus] = useState<InvoiceStatus | ''>('')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [detailInvoiceId, setDetailInvoiceId] = useState<string | null>(null)
  const [paymentInvoiceId, setPaymentInvoiceId] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['invoices', { scope, status, overdueOnly, page }],
    queryFn: () =>
      api.listInvoices({
        status: status || undefined,
        overdue: overdueOnly || undefined,
        page,
        page_size: 12,
      }),
  })

  const data = query.data
  const items = data?.items ?? []

  return (
    <div>
      <PageHeader
        title={scope === 'admin' ? 'Invoices & Payments' : 'Operational Billing'}
        subtitle={
          scope === 'admin'
            ? 'Track all invoices across centers, record partial or full manual payments, and verify balances.'
            : 'View invoices for your completed bookings and record customer payments (UPI, Card, Cash, Bank Transfer).'
        }
      />

      <Card className="mb-6 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-56">
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as InvoiceStatus | '')
                setPage(1)
              }}
            >
              <option value="">All Statuses</option>
              <option value="CONFIRMED">Unpaid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PAID">Paid</option>
              <option value="OVERDUE">Overdue</option>
            </Select>
          </div>

          <label className="flex items-center gap-2 text-sm text-[#544C43] cursor-pointer">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => {
                setOverdueOnly(e.target.checked)
                setPage(1)
              }}
              className="rounded accent-[#0F5C52]"
            />
            Show overdue only
          </label>
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : query.isError ? (
        <Alert tone="danger" title="Failed to load invoices">
          Please try again.
        </Alert>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          title="No invoices found"
          description="Invoices are automatically created when billable bookings are marked completed."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE9E0] bg-[#FAF8F5] text-xs text-[#615950]">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Invoice #</th>
                  <th className="px-5 py-3.5 font-semibold">Due Date</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Total</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Paid</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Outstanding</th>
                  <th className="px-5 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9E0]">
                {items.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#FCFBF9]">
                    <td className="px-5 py-3.5 font-bold text-[#1E1B18]">{inv.invoice_number}</td>
                    <td className="px-5 py-3.5 text-xs text-[#615950]">
                      {formatDate(inv.due_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums font-medium">
                      {formatPaise(inv.total_paise)}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-emerald-700">
                      {formatPaise(inv.amount_paid_paise)}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums font-bold text-[#1E1B18]">
                      {formatPaise(inv.outstanding_paise)}
                    </td>
                    <td className="px-5 py-3.5">
                      <InvoiceStatusBadge status={inv.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setDetailInvoiceId(inv.id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </Button>
                        {inv.outstanding_paise > 0 && (
                          <Button size="sm" onClick={() => setPaymentInvoiceId(inv.id)}>
                            <CreditCard className="h-3.5 w-3.5" />
                            Record Payment
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data && data.pages > 1 && (
            <div className="px-5 pb-4">
              <Pagination
                page={data.page}
                pages={data.pages}
                total={data.total}
                onPageChange={setPage}
              />
            </div>
          )}
        </Card>
      )}

      <InvoiceDetailModal
        invoiceId={detailInvoiceId}
        onClose={() => setDetailInvoiceId(null)}
        canRecordPayment
        onRecordPaymentClick={(id) => {
          setDetailInvoiceId(null)
          setPaymentInvoiceId(id)
        }}
      />

      <RecordPaymentModal
        invoiceId={paymentInvoiceId}
        onClose={() => setPaymentInvoiceId(null)}
      />
    </div>
  )
}
