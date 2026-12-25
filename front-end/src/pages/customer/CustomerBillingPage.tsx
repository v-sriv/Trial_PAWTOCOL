import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Eye, Receipt } from 'lucide-react'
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
import { formatDate, formatPaise } from '../../lib/format'

export function CustomerBillingPage() {
  const [status, setStatus] = useState<InvoiceStatus | ''>('')
  const [page, setPage] = useState(1)
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['invoices', { role: 'customer', status, page }],
    queryFn: () =>
      api.listInvoices({
        status: status || undefined,
        page,
        page_size: 10,
      }),
  })

  const data = query.data
  const items = data?.items ?? []

  return (
    <div>
      <PageHeader
        title="Invoices & Billing"
        subtitle="Review itemized charges, server-calculated totals, and recorded payment receipts."
      />

      <Card className="mb-6 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-56">
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as InvoiceStatus | '')
                setPage(1)
              }}
            >
              <option value="">All Invoice Statuses</option>
              <option value="CONFIRMED">Unpaid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PAID">Paid</option>
              <option value="OVERDUE">Overdue</option>
            </Select>
          </div>
          <p className="text-xs text-[#7D7469]">
            Payments are recorded by care center staff at checkout via UPI, Card, Cash, or Bank
            Transfer.
          </p>
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : query.isError ? (
        <Alert tone="danger" title="Unable to load invoices">
          Please refresh and try again.
        </Alert>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          title="No invoices found"
          description="Invoices are automatically generated when your pet's service booking is completed."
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
                  <th className="px-5 py-3.5 font-semibold text-right">Details</th>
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
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedInvoiceId(inv.id)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Button>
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
        invoiceId={selectedInvoiceId}
        onClose={() => setSelectedInvoiceId(null)}
      />
    </div>
  )
}
