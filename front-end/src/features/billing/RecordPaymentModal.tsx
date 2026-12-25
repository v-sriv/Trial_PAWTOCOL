import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { ApiError, type PaymentMethod } from '../../api/types'
import { Alert, Button, FormField, Input, Modal, Select } from '../../components/ui'
import { useToast } from '../../components/ui/ToastProvider'
import { formatPaise, paiseToRupees, rupeesToPaise } from '../../lib/format'

const paymentSchema = z.object({
  amount_rupees: z
    .string()
    .min(1, 'Amount is required')
    .refine((v) => !Number.isNaN(Number(v)) && Number(v) > 0, {
      message: 'Amount must be greater than ₹0',
    }),
  method: z.enum(['UPI', 'CASH', 'CARD', 'BANK_TRANSFER']),
  reference: z.string().max(120).optional().or(z.literal('')),
})

type PaymentFormValues = z.infer<typeof paymentSchema>

export function RecordPaymentModal({
  invoiceId,
  onClose,
}: {
  invoiceId: string | null
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const toast = useToast()

  const invoiceQuery = useQuery({
    queryKey: ['invoice', invoiceId],
    queryFn: () => api.getInvoice(invoiceId!),
    enabled: Boolean(invoiceId),
  })

  const invoice = invoiceQuery.data

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      amount_rupees: '',
      method: 'UPI',
      reference: '',
    },
  })

  useEffect(() => {
    if (invoice) {
      reset({
        amount_rupees: String(paiseToRupees(invoice.outstanding_paise)),
        method: 'UPI',
        reference: '',
      })
    }
  }, [invoice, reset])

  const mutation = useMutation({
    mutationFn: (values: PaymentFormValues) => {
      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `pay-${Date.now()}-${Math.random().toString(36).slice(2)}`
      return api.recordPayment(
        invoiceId!,
        {
          amount_paise: rupeesToPaise(Number(values.amount_rupees)),
          method: values.method as PaymentMethod,
          reference: values.reference || null,
        },
        idempotencyKey,
      )
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
      queryClient.invalidateQueries({ queryKey: ['invoice', invoiceId] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(
        `Payment of ${formatPaise(res.payment.amount_paise)} recorded`,
        `Invoice ${res.invoice.invoice_number} is now ${res.invoice.status.replace('_', ' ')}.`,
      )
      onClose()
    },
    onError: (err) => {
      toast.error(
        'Payment rejected',
        err instanceof ApiError ? err.message : 'Unable to record payment.',
      )
    },
  })

  return (
    <Modal
      open={Boolean(invoiceId)}
      onClose={onClose}
      title="Record Payment"
      subtitle={
        invoice
          ? `${invoice.invoice_number} · Outstanding balance: ${formatPaise(invoice.outstanding_paise)}`
          : 'Manual payment recording (UPI, Cash, Card, Bank Transfer)'
      }
    >
      <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
        {mutation.error instanceof ApiError && (
          <Alert tone="danger" title={mutation.error.code}>
            {mutation.error.message}
          </Alert>
        )}

        {invoice && (
          <div className="flex items-center justify-between rounded-xl border border-[#EFE9E0] bg-[#FAF8F5] px-4 py-3 text-sm">
            <span className="text-[#615950]">Remaining Balance</span>
            <div className="flex items-center gap-2">
              <strong className="tabular-nums text-[#0F5C52]">
                {formatPaise(invoice.outstanding_paise)}
              </strong>
              <button
                type="button"
                onClick={() =>
                  setValue('amount_rupees', String(paiseToRupees(invoice.outstanding_paise)))
                }
                className="rounded-md bg-white border border-[#DED5C8] px-2 py-0.5 text-xs font-medium text-[#1E1B18] hover:bg-[#F2EDE6] cursor-pointer"
              >
                Full
              </button>
              <button
                type="button"
                onClick={() =>
                  setValue(
                    'amount_rupees',
                    String(paiseToRupees(Math.round(invoice.outstanding_paise / 2))),
                  )
                }
                className="rounded-md bg-white border border-[#DED5C8] px-2 py-0.5 text-xs font-medium text-[#1E1B18] hover:bg-[#F2EDE6] cursor-pointer"
              >
                50%
              </button>
            </div>
          </div>
        )}

        <FormField
          label="Amount (INR ₹)"
          required
          error={errors.amount_rupees?.message}
          hint="Converted to integer paise in the API payload. Partial payments supported."
        >
          <Input type="number" step="0.01" {...register('amount_rupees')} placeholder="500.00" />
        </FormField>

        <FormField label="Payment Method" required error={errors.method?.message}>
          <Select {...register('method')}>
            <option value="UPI">UPI</option>
            <option value="CARD">Card</option>
            <option value="CASH">Cash</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
          </Select>
        </FormField>

        <FormField label="Transaction Reference" error={errors.reference?.message}>
          <Input {...register('reference')} placeholder="e.g., UPI-DEMO-123" />
        </FormField>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Record Payment
          </Button>
        </div>
      </form>
    </Modal>
  )
}
