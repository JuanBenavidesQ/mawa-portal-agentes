import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import DashboardClient from './DashboardClient'

export default async function DashboardPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Obtener perfil del agente (si existe)
  const { data: perfil } = await supabase
    .from('agentes')
    .select('*')
    .eq('user_id', user.id)
    .single()

  // Obtener ventas del agente
  const { data: ventas } = await supabase
    .from('codigos_plan')
    .select('*')
    .eq('agente_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50)

  return (
    <DashboardClient
      user={user}
      perfil={perfil}
      ventasIniciales={ventas || []}
    />
  )
}
