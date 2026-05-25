import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'regenera360-sovereign-key-2026';

// ═══════════════════════════════════════════════════════════════
// MIDDLEWARE GLOBAL
// ═══════════════════════════════════════════════════════════════
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Base de datos local (JSON persistente)
const DB_PATH = path.join(process.cwd(), 'data');
const PATIENTS_DB = path.join(DB_PATH, 'patients.json');
const STAFF_DB = path.join(DB_PATH, 'staff.json');
const APPOINTMENTS_DB = path.join(DB_PATH, 'appointments.json');
const PAYMENTS_DB = path.join(DB_PATH, 'payments.json');

// Crear directorio data si no existe
if (!fs.existsSync(DB_PATH)) {
  fs.mkdirSync(DB_PATH, { recursive: true });
}

// Inicializar bases de datos
const initializeDB = () => {
  if (!fs.existsSync(PATIENTS_DB)) {
    fs.writeFileSync(PATIENTS_DB, JSON.stringify([], null, 2));
  }
  if (!fs.existsSync(STAFF_DB)) {
    const defaultStaff = [
      {
        id: 'nelly-001',
        nombre: 'Nelly Administración',
        email: 'nelly@uroadvance.local',
        rol: 'administrador',
        password: bcrypt.hashSync('nelly123', 10), // Hash seguro
        permisos: ['agenda', 'cobros', 'pagos', 'reportes'],
        activo: true,
        fechaCreacion: new Date().toISOString(),
      },
      {
        id: 'doctor-001',
        nombre: 'Dr. Esteban J. Torres',
        email: 'dr.torres@uroadvance.local',
        rol: 'medico',
        password: bcrypt.hashSync('doctor123', 10),
        permisos: ['pacientes', 'clinica', 'historiales'],
        activo: true,
        fechaCreacion: new Date().toISOString(),
      },
    ];
    fs.writeFileSync(STAFF_DB, JSON.stringify(defaultStaff, null, 2));
  }
  if (!fs.existsSync(APPOINTMENTS_DB)) {
    fs.writeFileSync(APPOINTMENTS_DB, JSON.stringify([], null, 2));
  }
  if (!fs.existsSync(PAYMENTS_DB)) {
    fs.writeFileSync(PAYMENTS_DB, JSON.stringify([], null, 2));
  }
};

initializeDB();

// ═══════════════════════════════════════════════════════════════
// UTILIDADES
// ═══════════════════════════════════════════════════════════════
const readDB = (filePath: string) => {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return [];
  }
};

const writeDB = (filePath: string, data: any) => {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
};

const generateId = () => crypto.randomBytes(8).toString('hex');

const generateHash = (data: string) =>
  crypto.createHash('sha256').update(data).digest('hex');

// ═════════════════════════════════���═════════════════════════════
// AUTENTICACIÓN
// ═══════════════════════════════════════════════════════════════
const verifyToken = (token: string) => {
  try {
    return jwt.verify(token, JWT_SECRET) as any;
  } catch {
    return null;
  }
};

const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });

  const decoded = verifyToken(token);
  if (!decoded) return res.status(403).json({ error: 'Invalid token' });

  (req as any).user = decoded;
  next();
};

// ═══════════════════════════════════════════════════════════════
// PORTAL 1: PACIENTES NUEVOS (INTERNET)
// ═══════════════════════════════════════════════════════════════

// 1.1 Captura de Paciente + Firma Biométrica
app.post('/api/patient/capture', async (req: Request, res: Response) => {
  try {
    const {
      nombre,
      whatsapp,
      email,
      edad,
      tratamiento,
      urgencia,
      firma_base64,
      firma_telemetria,
      privacidad_aceptada,
    } = req.body;

    // Validaciones
    if (!nombre || !whatsapp || !tratamiento || !privacidad_aceptada) {
      return res
        .status(400)
        .json({ error: 'Campos requeridos faltantes' });
    }

    const paciente = {
      id: generateId(),
      nombre,
      whatsapp,
      email,
      edad,
      tratamiento,
      urgencia,
      firma_hash_sha256: generateHash(firma_base64),
      firma_telemetria,
      estado: 'pre-admisión',
      ip_address: req.ip,
      timestamp_creacion: new Date().toISOString(),
      privacidad_aceptada: true,
      contactado: false,
      folio: `URG-${Date.now().toString(36).toUpperCase()}`,
    };

    // Guardar firma en archivo separado
    const firmaPath = path.join(DB_PATH, `firma_${paciente.id}.png`);
    fs.writeFileSync(firmaPath, Buffer.from(firma_base64, 'base64'));

    // Guardar en base de datos
    const pacientes = readDB(PATIENTS_DB);
    pacientes.push(paciente);
    writeDB(PATIENTS_DB, pacientes);

    // Notificar a Nelly automáticamente
    console.log(`🔔 Nuevo paciente captado: ${nombre} (${paciente.folio})`);

    res.json({
      success: true,
      folio: paciente.folio,
      mensaje: 'Solicitud recibida correctamente',
      redirect_whatsapp: `https://wa.me/528718348756?text=Hola%20Dr.%20Torres%2C%20acabo%20de%20enviar%20mi%20solicitud%20BioEje.%20Mi%20nombre%20es%20${encodeURIComponent(nombre)}%20y%20mi%20folio%20es%20${paciente.folio}`,
    });
  } catch (error) {
    res.status(500).json({ error: 'Error al capturar paciente' });
  }
});

// 1.2 Estado de Paciente (tracking)
app.get('/api/patient/status/:folio', (req: Request, res: Response) => {
  const pacientes = readDB(PATIENTS_DB);
  const paciente = pacientes.find((p: any) => p.folio === req.params.folio);

  if (!paciente) {
    return res.status(404).json({ error: 'Paciente no encontrado' });
  }

  res.json({
    folio: paciente.folio,
    estado: paciente.estado,
    contactado: paciente.contactado,
    timestamp: paciente.timestamp_creacion,
  });
});

// ═══════════════════════════════════════════════════════════════
// PORTAL 2: NELLY (ADMINISTRACIÓN)
// ═══════════════════════════════════════════════════════════════

// 2.1 Login de Nelly
app.post('/api/admin/login', (req: Request, res: Response) => {
  const { email, password } = req.body;
  const staff = readDB(STAFF_DB);
  const user = staff.find((s: any) => s.email === email && s.rol === 'administrador');

  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Credenciales inválidas' });
  }

  const token = jwt.sign(
    { id: user.id, email: user.email, rol: user.rol },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  res.json({
    success: true,
    token,
    usuario: { id: user.id, nombre: user.nombre, rol: user.rol },
  });
});

// 2.2 Dashboard de Pacientes para Nelly
app.get('/api/admin/dashboard', authMiddleware, (req: Request, res: Response) => {
  const user = (req as any).user;
  if (user.rol !== 'administrador') {
    return res.status(403).json({ error: 'Acceso denegado' });
  }

  const pacientes = readDB(PATIENTS_DB);
  const citas = readDB(APPOINTMENTS_DB);
  const pagos = readDB(PAYMENTS_DB);

  const estadisticas = {
    total_pacientes: pacientes.length,
    pacientes_nuevos: pacientes.filter((p: any) => p.estado === 'pre-admisión').length,
    citas_hoy: citas.filter(
      (c: any) =>
        new Date(c.fecha).toDateString() ===
        new Date().toDateString()
    ).length,
    ingresos_mes: pagos
      .filter((p: any) => {
        const fecha = new Date(p.fecha);
        return (
          fecha.getMonth() === new Date().getMonth() &&
          fecha.getFullYear() === new Date().getFullYear();
        );
      })
      .reduce((sum: number, p: any) => sum + (p.monto || 0), 0),
  };

  res.json({
    estadisticas,
    pacientes_pendientes: pacientes
      .filter((p: any) => !p.contactado)
      .slice(0, 10),
    proximas_citas: citas
      .filter((c: any) => new Date(c.fecha) > new Date())
      .sort((a: any, b: any) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime())
      .slice(0, 10),
  });
});

// 2.3 Gestión de Agenda
app.post('/api/admin/appointment/create', authMiddleware, (req: Request, res: Response) => {
  const user = (req as any).user;
  if (user.rol !== 'administrador') {
    return res.status(403).json({ error: 'Acceso denegado' });
  }

  const { paciente_id, fecha, hora, tipo_consulta, notas } = req.body;

  const cita = {
    id: generateId(),
    paciente_id,
    fecha,
    hora,
    tipo_consulta,
    notas,
    estado: 'confirmada',
    creada_por: user.id,
    timestamp_creacion: new Date().toISOString(),
  };

  const citas = readDB(APPOINTMENTS_DB);
  citas.push(cita);
  writeDB(APPOINTMENTS_DB, citas);

  res.json({ success: true, cita });
});

// 2.4 Listado de Citas
app.get('/api/admin/appointments', authMiddleware, (req: Request, res: Response) => {
  const user = (req as any).user;
  if (user.rol !== 'administrador') {
    return res.status(403).json({ error: 'Acceso denegado' });
  }

  const citas = readDB(APPOINTMENTS_DB);
  const pacientes = readDB(PATIENTS_DB);

  const citasConDatos = citas.map((c: any) => ({
    ...c,
    paciente: pacientes.find((p: any) => p.id === c.paciente_id),
  }));

  res.json(citasConDatos);
});

// 2.5 Gestión de Pagos
app.post('/api/admin/payment/register', authMiddleware, (req: Request, res: Response) => {
  const user = (req as any).user;
  if (user.rol !== 'administrador') {
    return res.status(403).json({ error: 'Acceso denegado' });
  }

  const { paciente_id, monto, tipo_pago, concepto } = req.body;

  const pago = {
    id: generateId(),
    paciente_id,
    monto,
    tipo_pago, // 'efectivo', 'tarjeta', 'transferencia'
    concepto, // 'consulta', 'tratamiento', 'laboratorio'
    estado: 'completado',
    registrado_por: user.id,
    fecha: new Date().toISOString(),
  };

  const pagos = readDB(PAYMENTS_DB);
  pagos.push(pago);
  writeDB(PAYMENTS_DB, pagos);

  res.json({ success: true, pago });
});

// 2.6 Reportes de Ingresos
app.get('/api/admin/reports/income', authMiddleware, (req: Request, res: Response) => {
  const user = (req as any).user;
  if (user.rol !== 'administrador') {
    return res.status(403).json({ error: 'Acceso denegado' });
  }

  const pagos = readDB(PAYMENTS_DB);

  const ingresosPorMes = pagos.reduce((acc: any, pago: any) => {
    const fecha = new Date(pago.fecha);
    const mes = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
    acc[mes] = (acc[mes] || 0) + pago.monto;
    return acc;
  }, {});

  res.json(ingresosPorMes);
});

// 2.7 Marcar Paciente como Contactado
app.post('/api/admin/patient/mark-contacted', authMiddleware, (req: Request, res: Response) => {
  const user = (req as any).user;
  if (user.rol !== 'administrador') {
    return res.status(403).json({ error: 'Acceso denegado' });
  }

  const { paciente_id } = req.body;
  const pacientes = readDB(PATIENTS_DB);
  const paciente = pacientes.find((p: any) => p.id === paciente_id);

  if (!paciente) {
    return res.status(404).json({ error: 'Paciente no encontrado' });
  }

  paciente.contactado = true;
  paciente.estado = 'contactado';
  writeDB(PATIENTS_DB, pacientes);

  res.json({ success: true });
});

// ═══════════════════════════════════════════════════════════════
// PORTAL 3: DR. ESTEBAN TORRES (CLÍNICO)
// ═══════════════════════════════════════════════════════════════

// 3.1 Login del Doctor
app.post('/api/doctor/login', (req: Request, res: Response) => {
  const { email, password } = req.body;
  const staff = readDB(STAFF_DB);
  const user = staff.find((s: any) => s.email === email && s.rol === 'medico');

  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Credenciales inválidas' });
  }

  const token = jwt.sign(
    { id: user.id, email: user.email, rol: user.rol },
    JWT_SECRET,
    { expiresIn: '24h' }
  );

  res.json({
    success: true,
    token,
    usuario: { id: user.id, nombre: user.nombre, rol: user.rol },
  });
});

// 3.2 Dashboard Clínico del Doctor
app.get('/api/doctor/dashboard', authMiddleware, (req: Request, res: Response) => {
  const user = (req as any).user;
  if (user.rol !== 'medico') {
    return res.status(403).json({ error: 'Acceso denegado' });
  }

  const pacientes = readDB(PATIENTS_DB);
  const citas = readDB(APPOINTMENTS_DB);

  res.json({
    total_pacientes: pacientes.length,
    pacientes_contactados: pacientes.filter((p: any) => p.contactado).length,
    proximas_citas: citas
      .filter((c: any) => new Date(c.fecha) > new Date())
      .sort((a: any, b: any) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime())
      .slice(0, 5),
    pacientes_criticos: pacientes.filter((p: any) => p.urgencia === 'critica'),
  });
});

// 3.3 Obtener Paciente Específico (con firma)
app.get('/api/doctor/patient/:id', authMiddleware, (req: Request, res: Response) => {
  const user = (req as any).user;
  if (user.rol !== 'medico') {
    return res.status(403).json({ error: 'Acceso denegado' });
  }

  const pacientes = readDB(PATIENTS_DB);
  const paciente = pacientes.find((p: any) => p.id === req.params.id);

  if (!paciente) {
    return res.status(404).json({ error: 'Paciente no encontrado' });
  }

  // Obtener firma
  const firmaPath = path.join(DB_PATH, `firma_${paciente.id}.png`);
  let firma_base64 = null;
  if (fs.existsSync(firmaPath)) {
    firma_base64 = fs.readFileSync(firmaPath).toString('base64');
  }

  res.json({ ...paciente, firma_base64 });
});

// 3.4 Agregar Nota Clínica
app.post('/api/doctor/patient/:id/note', authMiddleware, (req: Request, res: Response) => {
  const user = (req as any).user;
  if (user.rol !== 'medico') {
    return res.status(403).json({ error: 'Acceso denegado' });
  }

  const { contenido, tipo } = req.body;
  const pacientes = readDB(PATIENTS_DB);
  const paciente = pacientes.find((p: any) => p.id === req.params.id);

  if (!paciente) {
    return res.status(404).json({ error: 'Paciente no encontrado' });
  }

  if (!paciente.notas_clinicas) {
    paciente.notas_clinicas = [];
  }

  paciente.notas_clinicas.push({
    id: generateId(),
    contenido,
    tipo, // 'evaluacion', 'tratamiento', 'seguimiento'
    fecha: new Date().toISOString(),
    medico: user.id,
  });

  writeDB(PATIENTS_DB, pacientes);
  res.json({ success: true });
});

// ═══════════════════════════════════════════════════════════════
// HEALTH CHECK
// ═══════════════════════════════════════════════════════════════
app.get('/api/health', (req: Request, res: Response) => {
  const pacientes = readDB(PATIENTS_DB);
  const citas = readDB(APPOINTMENTS_DB);
  const pagos = readDB(PAYMENTS_DB);

  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: {
      pacientes: pacientes.length,
      citas: citas.length,
      pagos: pagos.length,
    },
  });
});

// ═══════════════════════════════════════════════════════════════
// INICIAR SERVIDOR
// ═══════════════════════════════════════════════════════════════
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════╗
║     REGENERA360 UROADVANCE SERVER INICIADO              ║
║     🏥 Backend ejecutando en puerto ${PORT}             ║
║     📁 Base de datos: ${DB_PATH}        ║
╠════════════════════════════════════════════════════════╣
║  PORTALES ACTIVOS:                                   ║
║  1️⃣  PACIENTES (Internet): /patient/capture         ║
║  2️⃣  NELLY (Admin): /admin/login                    ║
║  3️⃣  DR. TORRES (Clínico): /doctor/login            ║
╚════════════════════════════════════════════════════════╝
  `);
});

export default app;
