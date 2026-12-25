import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CheckCircle2, Sparkles, WifiOff } from 'lucide-react'
import { api, API_BASE_URL, USE_MOCK_API } from '../api/client'
import { DEMO_ACCOUNTS } from '../api/mockData'
import { ApiError } from '../api/types'
import { Alert, Button, Card, FormField, Input } from '../components/ui'
import { useToast } from '../components/ui/ToastProvider'
import { getHomePathForRole, useAuth } from '../features/auth/AuthContext'
import { AuthLayout } from '../layouts/AuthLayout'

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

type LoginFormValues = z.infer<typeof loginSchema>

export function LoginPage() {
  const { login, isLoading } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [serverError, setServerError] = useState<string | null>(null)

  const healthQuery = useQuery({
    queryKey: ['api-health'],
    queryFn: () => api.health(),
    enabled: !USE_MOCK_API,
    retry: false,
  })

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null)
    try {
      const user = await login(values)
      toast.success(`Welcome back, ${user.full_name}`)
      navigate(getHomePathForRole(user.role), { replace: true })
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.')
    }
  }

  const handleDemoFill = async (email: string, password: string) => {
    setValue('email', email)
    setValue('password', password)
    await onSubmit({ email, password })
  }

  return (
    <AuthLayout
      title="Sign in to PAWTOCOL"
      subtitle="Access your Customer, Staff, or Admin workspace."
    >
      {!USE_MOCK_API && (
        <div className="mb-4">
          {healthQuery.isSuccess ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                Connected to backend API at <code className="font-mono">{API_BASE_URL}</code>
              </span>
            </div>
          ) : healthQuery.isError ? (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900">
              <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                Backend API unreachable at <code className="font-mono">{API_BASE_URL}</code>. Start
                FastAPI to sign in.
              </span>
            </div>
          ) : null}
        </div>
      )}

      <Card className="p-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <Alert tone="danger" title="Sign-in failed">
              {serverError}
            </Alert>
          )}

          <FormField label="Email Address" required error={errors.email?.message}>
            <Input
              type="email"
              autoComplete="email"
              placeholder="sarah@example.com"
              {...register('email')}
            />
          </FormField>

          <FormField label="Password" required error={errors.password?.message}>
            <Input
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              {...register('password')}
            />
          </FormField>

          <Button type="submit" className="w-full" size="lg" loading={isLoading}>
            Sign In
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-[#615950]">
          New pet parent?{' '}
          <Link to="/register" className="font-semibold text-[#0F5C52] hover:underline">
            Create a customer account
          </Link>
        </p>
      </Card>

      {USE_MOCK_API && (
        <div className="mt-6 rounded-2xl border border-[#E7E0D6] bg-white p-4">
          <div className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F5C52]">
            <Sparkles className="h-3.5 w-3.5" />
            Demo Accounts (One-Click Sign In)
          </div>
          <div className="space-y-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={isLoading}
                onClick={() => handleDemoFill(acc.email, acc.password)}
                className="flex w-full items-center justify-between rounded-xl border border-[#EFE9E0] bg-[#FAF8F5] px-3.5 py-2.5 text-left transition-colors hover:border-[#0F5C52]/40 hover:bg-[#E6F2F0]/50 cursor-pointer"
              >
                <div>
                  <p className="text-xs font-bold text-[#1E1B18]">{acc.label}</p>
                  <p className="text-[11px] text-[#615950]">{acc.description}</p>
                </div>
                <span className="rounded-lg bg-white border border-[#E2D9CE] px-2 py-1 text-[11px] font-semibold text-[#0F5C52]">
                  Enter →
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthLayout>
  )
}
