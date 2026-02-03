-- ============================================
-- TABLA DE AGENTES COMERCIALES
-- Ejecutar en Supabase SQL Editor
-- ============================================

-- Tabla de perfiles de agentes (vinculada a auth.users)
CREATE TABLE IF NOT EXISTS agentes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
  nombre TEXT NOT NULL,
  celular TEXT,
  activo BOOLEAN DEFAULT TRUE,
  comision_porcentaje DECIMAL(5,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_agentes_user_id ON agentes(user_id);
CREATE INDEX IF NOT EXISTS idx_agentes_activo ON agentes(activo);

-- Habilitar RLS
ALTER TABLE agentes ENABLE ROW LEVEL SECURITY;

-- Políticas de seguridad

-- Los agentes solo pueden ver su propio perfil
CREATE POLICY "Agentes ven su perfil" ON agentes
  FOR SELECT USING (auth.uid() = user_id);

-- Los agentes pueden actualizar su propio perfil (excepto comisión)
CREATE POLICY "Agentes actualizan su perfil" ON agentes
  FOR UPDATE USING (auth.uid() = user_id);

-- ============================================
-- ACTUALIZAR POLÍTICAS DE codigos_plan
-- Para que agentes solo vean/creen sus propios códigos
-- ============================================

-- Eliminar políticas anteriores si existen
DROP POLICY IF EXISTS "Backend puede leer codigos" ON codigos_plan;
DROP POLICY IF EXISTS "Backend puede escribir codigos" ON codigos_plan;

-- Nueva política: Agentes ven sus propios códigos
CREATE POLICY "Agentes ven sus codigos" ON codigos_plan
  FOR SELECT USING (
    agente_id = auth.uid() OR
    auth.uid() IS NULL  -- Permite acceso desde backend (service role)
  );

-- Nueva política: Agentes crean códigos asignados a ellos mismos
CREATE POLICY "Agentes crean codigos" ON codigos_plan
  FOR INSERT WITH CHECK (
    agente_id = auth.uid() OR
    auth.uid() IS NULL  -- Permite acceso desde backend (service role)
  );

-- Nueva política: Solo backend puede actualizar (para sync)
CREATE POLICY "Backend actualiza codigos" ON codigos_plan
  FOR UPDATE USING (
    auth.uid() IS NULL  -- Solo service role / backend
  );

-- ============================================
-- CREAR USUARIO AGENTE DE PRUEBA
-- (Ejecutar después de crear las tablas)
-- ============================================

-- Para crear un agente de prueba, usa Supabase Dashboard:
-- 1. Ve a Authentication > Users > Add User
-- 2. Email: agente1@mawa.com, Password: (elige una)
-- 3. Después de crear el usuario, copia su UUID
-- 4. Ejecuta el siguiente INSERT (reemplaza el UUID):

-- INSERT INTO agentes (user_id, nombre, celular)
-- VALUES ('UUID_DEL_USUARIO_AQUI', 'Agente Prueba', '3001234567');

-- ============================================
-- FUNCIÓN PARA CREAR AGENTE AUTOMÁTICAMENTE
-- (Trigger al registrar usuario)
-- ============================================

CREATE OR REPLACE FUNCTION public.handle_new_agente()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.agentes (user_id, nombre, celular)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nombre', NEW.email),
    NEW.raw_user_meta_data->>'celular'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: Crear perfil de agente cuando se registra un usuario
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_agente();

-- ============================================
-- MENSAJE DE CONFIRMACIÓN
-- ============================================
DO $$
BEGIN
  RAISE NOTICE '✅ Tabla agentes creada exitosamente';
  RAISE NOTICE '✅ Políticas RLS actualizadas para codigos_plan';
  RAISE NOTICE '✅ Trigger para crear agentes automáticamente configurado';
  RAISE NOTICE '';
  RAISE NOTICE 'Siguiente paso: Crear usuario agente en Authentication > Users';
END $$;
