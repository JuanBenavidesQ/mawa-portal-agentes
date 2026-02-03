import { customAlphabet } from 'nanoid'

// Genera código tipo MAWA-ABC123 (6 caracteres alfanuméricos)
const generateId = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 6)

export function generarCodigoVenta(): string {
  return `MAWA-${generateId()}`
}

// Formatea número como moneda COP
export function formatCOP(amount: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

// Formatea fecha
export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(date))
}

// Tipos de planes disponibles (sincronizados con backend/src/config/planes.config.ts)
export const PLANES_DISPONIBLES = [
  { key: 'PACIFICO_PISCINA', nombre: 'Pacífico - Piscina', precio: 60000, precioWeb: 54000 },
  { key: 'PACIFICO_PUENTES', nombre: 'Pacífico - Puentes', precio: 60000, precioWeb: 54000 },
  { key: 'TRAVESIA', nombre: 'Travesía', precio: 70000, precioWeb: 63000 },
  { key: 'INFANTIL', nombre: 'Plan Infantil', precio: 40000 },
  { key: 'ALOJAMIENTO_ADULTO', nombre: 'Alojamiento Adulto', precio: 100000 },
  { key: 'ALOJAMIENTO_NINO', nombre: 'Alojamiento Niño', precio: 80000 },
  { key: 'ALIMENTACION_ADULTO', nombre: 'Alimentación Adulto', precio: 40000 },
  { key: 'ALIMENTACION_NINO', nombre: 'Alimentación Niño', precio: 30000 },
  { key: 'PISCINA_ADULTO', nombre: 'Piscina Adulto', precio: 20000 },
  { key: 'PISCINA_NINO', nombre: 'Piscina Niño', precio: 15000 },
] as const

export type PlanKey = typeof PLANES_DISPONIBLES[number]['key']

// Métodos de pago para agentes comerciales
export const METODOS_PAGO = [
  { key: 'DEPOSITO', nombre: 'Depósito bancario' },
  { key: 'BOLD', nombre: 'Bold (datáfono)' },
  { key: 'EFECTIVO', nombre: 'Efectivo' },
] as const
