import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowRight } from 'lucide-react'
import { ApiError } from '../api/types'
import { Alert, Button, Card, FormField, Input } from '../components/ui'
import { useToast } from '../components/ui/ToastProvider'
import { useAuth } from '../features/auth/AuthContext'
import { AuthLayout } from '../layouts/AuthLayout'

const registerSchema = z
  .object({
    full_name: z.string().min(2, 'Full name must be at least 2 characters').max(120),
    email: z.string().email('Enter a valid email address'),
    phone: z.string().max(20, 'Phone must be 20 characters or fewer').optional().or(z.literal('')),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirm_password: z.string().min(1, 'Please confirm your password'),
  })
  .refine((v) => v.password === v.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  })

type RegisterFormValues = z.infer<typeof registerSchema>

export function RegisterPage() {
  const { register: registerAccount, isLoading } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      full_name: '',
      email: '',
      phone: '',
      password: '',
      confirm_password: '',
    },
  })

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null)
    try {
      // Per API_CONTRACT.md & AGENT.md: role is never sent in public registration
      const user = await registerAccount({
        full_name: values.full_name,
        email: values.email,
        password: values.password,
        phone: values.phone ? values.phone : null,
      })
      toast.success(`Welcome to PAWTOCOL, ${user.full_name}!`, 'Add your first pet to start booking.')
      navigate('/customer', { replace: true })
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Registration failed. Try again.')
    }
  }

  return (
    <AuthLayout
      title="Create your Pet Parent account"
      subtitle="Manage pet profiles, vaccination records, bookings, and invoices in one place."
    >
      <Card className="p-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <Alert tone="danger" title="Registration error">
              {serverError}
            </Alert>
          )}

          <FormField label="Full Name" required error={errors.full_name?.message}>
            <Input {...register('full_name')} placeholder="Sarah Fernandes" />
          </FormField>

          <FormField label="Email Address" required error={errors.email?.message}>
            <Input type="email" {...register('email')} placeholder="sarah@example.com" />
          </FormField>

          <FormField label="Phone Number" error={errors.phone?.message}>
            <Input {...register('phone')} placeholder="+91 98200 20001" />
          </FormField>

          <FormField
            label="Password"
            required
            error={errors.password?.message}
            hint="Minimum 8 characters"
          >
            <Input type="password" {...register('password')} placeholder="••••••••" />
          </FormField>

          <FormField label="Confirm Password" required error={errors.confirm_password?.message}>
            <Input type="password" {...register('confirm_password')} placeholder="••••••••" />
          </FormField>

          <Button type="submit" className="w-full" size="lg" loading={isLoading}>
            Create Customer Account
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-[#615950]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#0F5C52] hover:underline">
            Sign in instead
          </Link>
        </p>
      </Card>
    </AuthLayout>
  )
}
