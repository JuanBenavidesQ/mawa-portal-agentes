'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { User } from '@supabase/supabase-js'
import {
  generarCodigoVenta,
  formatCOP,
  formatDate,
  PLANES_DISPONIBLES,
  METODOS_PAGO,
  PlanKey,
} from '@/lib/utils'

type Venta = {
  id: string
  codigo: string
  plan_nombre: string
  cliente_nombre: string
  cliente_celular: string
  monto: number
  estado: string
  created_at: string
}

type Props = {
  user: User
  perfil: { nombre: string } | null
  ventasIniciales: Venta[]
}

export default function DashboardClient({ user, perfil, ventasIniciales }: Props) {
  const router = useRouter()
  const supabase = createClient()

  // Estado del formulario
  const [formData, setFormData] = useState({
    clienteNombre: '',
    clienteCelular: '',
    clienteEmail: '',
    planKey: 'TRAVESIA' as PlanKey,
    numPersonas: 1,
    metodoPago: 'DEPOSITO',
    referenciaPago: '',
    notas: '',
    aplicarDescuento: false,
  })
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState<{ codigo: string; mensaje: string } | null>(null)
  const [error, setError] = useState('')

  // Lista de ventas
  const [ventas, setVentas] = useState<Venta[]>(ventasIniciales)

  // Tab activo
  const [tab, setTab] = useState<'nueva' | 'historial'>('nueva')

  const planSeleccionado = PLANES_DISPONIBLES.find((p) => p.key === formData.planKey)!
  const tieneDescuento = 'precioWeb' in planSeleccionado && planSeleccionado.precioWeb
  const precioUnitario = formData.aplicarDescuento && tieneDescuento
    ? (planSeleccionado as any).precioWeb
    : planSeleccionado.precio
  const totalVenta = precioUnitario * formData.numPersonas
  const ahorro = tieneDescuento && formData.aplicarDescuento
    ? (planSeleccionado.precio - (planSeleccionado as any).precioWeb) * formData.numPersonas
    : 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess(null)
    setLoading(true)

    try {
      // Generar código único
      const codigo = generarCodigoVenta()

      // Crear venta en Supabase
      const { data, error: insertError } = await supabase
        .from('codigos_plan')
        .insert({
          codigo,
          plan_tipo_key: formData.planKey,
          plan_nombre: planSeleccionado.nombre,
          monto: totalVenta,
          cliente_nombre: formData.clienteNombre.toUpperCase(),
          cliente_celular: formData.clienteCelular,
          cliente_email: formData.clienteEmail || null,
          num_personas: formData.numPersonas,
          metodo_pago: formData.metodoPago,
          referencia_pago: formData.referenciaPago || null,
          notas: formData.notas || null,
          agente_id: user.id,
          agente_nombre: perfil?.nombre || user.email,
          estado: 'PENDIENTE',
          sincronizado_local: false,
        })
        .select()
        .single()

      if (insertError) {
        throw insertError
      }

      // Éxito
      setSuccess({
        codigo,
        mensaje: `Venta registrada. El cliente debe presentar este código en caja.`,
      })

      // Agregar a la lista de ventas
      if (data) {
        setVentas((prev) => [data, ...prev])
      }

      // Limpiar formulario
      setFormData({
        clienteNombre: '',
        clienteCelular: '',
        clienteEmail: '',
        planKey: 'TRAVESIA',
        numPersonas: 1,
        metodoPago: 'DEPOSITO',
        referenciaPago: '',
        notas: '',
        aplicarDescuento: false,
      })
    } catch (err: any) {
      console.error('Error creando venta:', err)
      setError(err.message || 'Error al registrar la venta')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const copiarCodigo = (codigo: string) => {
    navigator.clipboard.writeText(codigo)
    alert(`Código ${codigo} copiado al portapapeles`)
  }

  const compartirWhatsApp = (venta: { codigo: string; cliente_celular: string; plan_nombre: string; monto: number }) => {
    const mensaje = encodeURIComponent(
      `Hola! Tu código de reserva en Mawa es: *${venta.codigo}*\n\n` +
      `Plan: ${venta.plan_nombre}\n` +
      `Total: ${formatCOP(venta.monto)}\n\n` +
      `Presenta este código en la caja al llegar. ¡Te esperamos!`
    )
    window.open(`https://wa.me/57${venta.cliente_celular}?text=${mensaje}`, '_blank')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-emerald-700 text-white shadow-lg">
        <div className="max-w-4xl mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold">Mawa</h1>
            <p className="text-emerald-200 text-sm">{perfil?.nombre || user.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="text-sm bg-emerald-600 hover:bg-emerald-800 px-4 py-2 rounded-lg transition"
          >
            Salir
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="max-w-4xl mx-auto px-4 mt-4">
        <div className="flex gap-2">
          <button
            onClick={() => setTab('nueva')}
            className={`px-6 py-2 rounded-lg font-medium transition ${
              tab === 'nueva'
                ? 'bg-emerald-600 text-white'
                : 'bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            Nueva Venta
          </button>
          <button
            onClick={() => setTab('historial')}
            className={`px-6 py-2 rounded-lg font-medium transition ${
              tab === 'historial'
                ? 'bg-emerald-600 text-white'
                : 'bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            Mis Ventas ({ventas.length})
          </button>
        </div>
      </div>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 py-6">
        {tab === 'nueva' ? (
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-800 mb-4">Registrar Nueva Venta</h2>

            {/* Success Message */}
            {success && (
              <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">✅</span>
                  <div>
                    <p className="font-bold text-emerald-800 text-lg">{success.codigo}</p>
                    <p className="text-emerald-700 text-sm">{success.mensaje}</p>
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => copiarCodigo(success.codigo)}
                    className="text-sm bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition"
                  >
                    📋 Copiar Código
                  </button>
                </div>
              </div>
            )}

            {/* Error Message */}
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Datos del Cliente */}
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nombre del Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.clienteNombre}
                    onChange={(e) => setFormData({ ...formData, clienteNombre: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    placeholder="Juan Pérez"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Celular *
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.clienteCelular}
                    onChange={(e) => setFormData({ ...formData, clienteCelular: e.target.value.replace(/\D/g, '') })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    placeholder="3001234567"
                    maxLength={10}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email (opcional)
                </label>
                <input
                  type="email"
                  value={formData.clienteEmail}
                  onChange={(e) => setFormData({ ...formData, clienteEmail: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  placeholder="cliente@email.com"
                />
              </div>

              {/* Plan y Personas */}
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Plan *
                  </label>
                  <select
                    value={formData.planKey}
                    onChange={(e) => setFormData({ ...formData, planKey: e.target.value as PlanKey })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  >
                    {PLANES_DISPONIBLES.map((plan) => (
                      <option key={plan.key} value={plan.key}>
                        {plan.nombre} - {formatCOP(plan.precio)}
                        {'precioWeb' in plan ? ` (Web: ${formatCOP(plan.precioWeb as number)})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Número de Personas *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    required
                    value={formData.numPersonas}
                    onChange={(e) => setFormData({ ...formData, numPersonas: parseInt(e.target.value) || 1 })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>

              {/* Descuento por compra anticipada */}
              {tieneDescuento && (
                <div className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <input
                    type="checkbox"
                    id="aplicarDescuento"
                    checked={formData.aplicarDescuento}
                    onChange={(e) => setFormData({ ...formData, aplicarDescuento: e.target.checked })}
                    className="w-5 h-5 text-amber-600 border-gray-300 rounded focus:ring-amber-500"
                  />
                  <label htmlFor="aplicarDescuento" className="text-sm text-amber-800">
                    <span className="font-medium">Aplicar descuento por compra anticipada</span>
                    <span className="block text-amber-600">
                      Precio web: {formatCOP((planSeleccionado as any).precioWeb)} por persona
                      (Ahorro: {formatCOP(planSeleccionado.precio - (planSeleccionado as any).precioWeb)} c/u)
                    </span>
                  </label>
                </div>
              )}

              {/* Pago */}
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Método de Pago *
                  </label>
                  <select
                    value={formData.metodoPago}
                    onChange={(e) => setFormData({ ...formData, metodoPago: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  >
                    {METODOS_PAGO.map((metodo) => (
                      <option key={metodo.key} value={metodo.key}>
                        {metodo.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Referencia de Pago
                  </label>
                  <input
                    type="text"
                    value={formData.referenciaPago}
                    onChange={(e) => setFormData({ ...formData, referenciaPago: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    placeholder="Número de comprobante"
                  />
                </div>
              </div>

              {/* Notas */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Notas (opcional)
                </label>
                <textarea
                  value={formData.notas}
                  onChange={(e) => setFormData({ ...formData, notas: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  rows={2}
                  placeholder="Observaciones adicionales..."
                />
              </div>

              {/* Total */}
              <div className="bg-emerald-50 p-4 rounded-lg border border-emerald-200">
                <div className="flex justify-between items-center">
                  <span className="text-gray-700">Total a cobrar:</span>
                  <span className="text-2xl font-bold text-emerald-700">
                    {formatCOP(totalVenta)}
                  </span>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  {formData.numPersonas} persona(s) x {formatCOP(precioUnitario)}
                  {formData.aplicarDescuento && ' (precio anticipado)'}
                </p>
                {ahorro > 0 && (
                  <p className="text-sm text-amber-600 mt-1 font-medium">
                    Ahorro total: {formatCOP(ahorro)}
                  </p>
                )}
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed text-lg"
              >
                {loading ? 'Registrando...' : 'Generar Código de Venta'}
              </button>
            </form>
          </div>
        ) : (
          /* Historial de Ventas */
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-800">Historial de Ventas</h2>
            </div>

            {ventas.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                No tienes ventas registradas aún
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {ventas.map((venta) => (
                  <div key={venta.id} className="p-4 hover:bg-gray-50">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-mono font-bold text-emerald-700 text-lg">
                          {venta.codigo}
                        </p>
                        <p className="text-gray-800 font-medium">{venta.cliente_nombre}</p>
                        <p className="text-sm text-gray-500">{venta.cliente_celular}</p>
                        <p className="text-sm text-gray-600 mt-1">
                          {venta.plan_nombre} • {formatCOP(venta.monto)}
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                          {formatDate(venta.created_at)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span
                          className={`px-2 py-1 rounded text-xs font-medium ${
                            venta.estado === 'PENDIENTE'
                              ? 'bg-yellow-100 text-yellow-800'
                              : venta.estado === 'CANJEADO'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {venta.estado}
                        </span>
                        <div className="flex gap-1">
                          <button
                            onClick={() => copiarCodigo(venta.codigo)}
                            className="text-xs bg-gray-100 hover:bg-gray-200 px-2 py-1 rounded transition"
                            title="Copiar código"
                          >
                            📋
                          </button>
                          <button
                            onClick={() => compartirWhatsApp(venta)}
                            className="text-xs bg-green-100 hover:bg-green-200 px-2 py-1 rounded transition"
                            title="Enviar por WhatsApp"
                          >
                            📱
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
