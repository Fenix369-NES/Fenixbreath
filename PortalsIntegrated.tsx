import React, { useState, useEffect } from 'react';

// ═══════════════════════════════════════════════════════════════
// PORTAL 1: PACIENTES (INTERNET - CAPTACIÓN)
// ═══════════════════════════════════════════════════════════════

export const PatientPortal = () => {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    nombre: '',
    whatsapp: '',
    email: '',
    edad: '',
    tratamiento: '',
    urgencia: '',
  });
  const [firma, setFirma] = useState<string>('');
  const [success, setSuccess] = useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFirma = (canvas: HTMLCanvasElement) => {
    setFirma(canvas.toDataURL('image/png'));
  };

  const handleSubmit = async () => {
    if (!firma) {
      alert('Por favor firmar antes de enviar');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/patient/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          firma_base64: firma,
          firma_telemetria: { duración: 'xx segundos' },
          privacidad_aceptada: true,
        }),
      });

      const data = await response.json();
      if (data.success) {
        setSuccess(true);
        // Redirigir a WhatsApp
        window.location.href = data.redirect_whatsapp;
      }
    } catch (error) {
      alert('Error al enviar solicitud');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1>🏥 REGENERA360 UroAdvance</h1>
        <p>Formulario de Evaluación BioEje</p>
      </div>

      {/* Progress */}
      <div style={styles.progressBar}>
        <div style={{ ...styles.progressStep, backgroundColor: step >= 1 ? '#7EC850' : '#ccc' }}>
          1. Identidad
        </div>
        <div style={{ ...styles.progressStep, backgroundColor: step >= 2 ? '#7EC850' : '#ccc' }}>
          2. Biomarcadores
        </div>
        <div style={{ ...styles.progressStep, backgroundColor: step >= 3 ? '#7EC850' : '#ccc' }}>
          3. Consentimiento
        </div>
      </div>

      {/* Step 1: Identidad */}
      {step === 1 && (
        <div style={styles.formStep}>
          <h2>Tu Información Personal</h2>
          <input
            type="text"
            name="nombre"
            placeholder="Nombre completo"
            value={formData.nombre}
            onChange={handleInputChange}
            style={styles.input}
          />
          <input
            type="tel"
            name="whatsapp"
            placeholder="WhatsApp (10 dígitos)"
            value={formData.whatsapp}
            onChange={handleInputChange}
            style={styles.input}
          />
          <input
            type="email"
            name="email"
            placeholder="Email (opcional)"
            value={formData.email}
            onChange={handleInputChange}
            style={styles.input}
          />
          <input
            type="number"
            name="edad"
            placeholder="Edad"
            value={formData.edad}
            onChange={handleInputChange}
            style={styles.input}
          />
          <button onClick={() => setStep(2)} style={styles.btnNext}>
            Siguiente →
          </button>
        </div>
      )}

      {/* Step 2: Tratamiento */}
      {step === 2 && (
        <div style={styles.formStep}>
          <h2>¿Qué te trae a REGENERA360?</h2>
          <select
            name="tratamiento"
            value={formData.tratamiento}
            onChange={handleInputChange}
            style={styles.select}
          >
            <option value="">Selecciona tu interés</option>
            <option value="regen-shot">Regen Shot 360°</option>
            <option value="laser-holmium">Ablación Láser</option>
            <option value="exosomas">Terapia con Exosomas</option>
            <option value="auditoria">Auditoría Preventiva</option>
          </select>

          <select
            name="urgencia"
            value={formData.urgencia}
            onChange={handleInputChange}
            style={styles.select}
          >
            <option value="">Urgencia</option>
            <option value="baja">Baja - Consulta general</option>
            <option value="media">Media - En 1-2 semanas</option>
            <option value="alta">Alta - Esta semana</option>
            <option value="critica">Crítica - Hoy si es posible</option>
          </select>

          <div style={styles.buttonGroup}>
            <button onClick={() => setStep(1)} style={styles.btnBack}>
              ← Atrás
            </button>
            <button onClick={() => setStep(3)} style={styles.btnNext}>
              Siguiente →
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Firma + Consentimiento */}
      {step === 3 && (
        <div style={styles.formStep}>
          <h2>Firma Digital de Consentimiento</h2>
          <SignaturePad onSign={handleFirma} />
          <label style={styles.checkbox}>
            <input type="checkbox" defaultChecked /> Acepto el aviso de privacidad y términos
          </label>
          <button onClick={handleSubmit} disabled={loading} style={styles.btnSubmit}>
            {loading ? 'Enviando...' : '✓ Enviar Solicitud'}
          </button>
        </div>
      )}

      {/* Success */}
      {success && (
        <div style={styles.successBox}>
          <h2>✅ ¡Solicitud Recibida!</h2>
          <p>Serás redirigido a WhatsApp en 2 segundos...</p>
        </div>
      )}
    </div>
  );
};

// Componente Firma Digital
const SignaturePad = ({ onSign }: { onSign: (canvas: HTMLCanvasElement) => void }) => {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = React.useState(false);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#7EC850';

    const handleMouseDown = () => setIsDrawing(true);
    const handleMouseUp = () => setIsDrawing(false);

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDrawing) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      ctx.lineTo(x, y);
      ctx.stroke();
    };

    canvas.addEventListener('mousedown', handleMouseDown);
    canvas.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('mousemove', handleMouseMove);

    return () => {
      canvas.removeEventListener('mousedown', handleMouseDown);
      canvas.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('mousemove', handleMouseMove);
    };
  }, [isDrawing]);

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={400}
        height={150}
        style={{
          border: '2px solid #7EC850',
          borderRadius: '4px',
          cursor: 'crosshair',
          backgroundColor: '#f5f5f5',
        }}
      />
      <div style={{ marginTop: '10px', display: 'flex', gap: '10px' }}>
        <button
          onClick={() => {
            const canvas = canvasRef.current;
            if (canvas) {
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
              }
            }
          }}
          style={styles.btnSecondary}
        >
          Limpiar
        </button>
        <button
          onClick={() => canvasRef.current && onSign(canvasRef.current)}
          style={styles.btnSecondary}
        >
          ✓ Confirmar Firma
        </button>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// PORTAL 2: NELLY (ADMINISTRACIÓN)
// ═══════════════════════════════════════════════════════════════

export const AdminPortal = () => {
  const [token, setToken] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [newAppointment, setNewAppointment] = useState({
    paciente_id: '',
    fecha: '',
    hora: '',
    tipo_consulta: '',
  });
  const [newPayment, setNewPayment] = useState({
    paciente_id: '',
    monto: 0,
    tipo_pago: 'efectivo',
    concepto: 'consulta',
  });

  const handleLogin = async () => {
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'nelly@uroadvance.local',
          password: 'nelly123',
        }),
      });
      const data = await response.json();
      setToken(data.token);
      fetchDashboard(data.token);
    } catch (error) {
      alert('Error al iniciar sesión');
    }
  };

  const fetchDashboard = async (authToken: string) => {
    try {
      const response = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await response.json();
      setDashboard(data);
    } catch (error) {
      alert('Error al cargar dashboard');
    }
  };

  const handleCreateAppointment = async () => {
    try {
      const response = await fetch('/api/admin/appointment/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newAppointment),
      });
      const data = await response.json();
      if (data.success) {
        alert('✓ Cita agendada');
        fetchDashboard(token!);
        setNewAppointment({ paciente_id: '', fecha: '', hora: '', tipo_consulta: '' });
      }
    } catch (error) {
      alert('Error al crear cita');
    }
  };

  const handleRegisterPayment = async () => {
    try {
      const response = await fetch('/api/admin/payment/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newPayment),
      });
      const data = await response.json();
      if (data.success) {
        alert('✓ Pago registrado');
        setNewPayment({ paciente_id: '', monto: 0, tipo_pago: 'efectivo', concepto: 'consulta' });
      }
    } catch (error) {
      alert('Error al registrar pago');
    }
  };

  if (!token) {
    return (
      <div style={styles.loginContainer}>
        <h1>🔐 NELLY - Sistema Administrativo</h1>
        <button onClick={handleLogin} style={styles.btnSubmit}>
          Iniciar Sesión
        </button>
      </div>
    );
  }

  return (
    <div style={styles.adminContainer}>
      <div style={styles.adminHeader}>
        <h1>👩‍💼 NELLY - Administración de Pacientes</h1>
        <button onClick={() => setToken(null)} style={styles.btnLogout}>
          Cerrar Sesión
        </button>
      </div>

      {/* Tabs */}
      <div style={styles.tabs}>
        <button
          style={{ ...styles.tab, ...(activeTab === 'dashboard' && styles.tabActive) }}
          onClick={() => setActiveTab('dashboard')}
        >
          Dashboard
        </button>
        <button
          style={{ ...styles.tab, ...(activeTab === 'agenda' && styles.tabActive) }}
          onClick={() => setActiveTab('agenda')}
        >
          Agenda
        </button>
        <button
          style={{ ...styles.tab, ...(activeTab === 'pagos' && styles.tabActive) }}
          onClick={() => setActiveTab('pagos')}
        >
          Pagos
        </button>
      </div>

      {/* Dashboard */}
      {activeTab === 'dashboard' && dashboard && (
        <div style={styles.tabContent}>
          <div style={styles.statsGrid}>
            <div style={styles.statCard}>
              <h3>{dashboard.estadisticas.total_pacientes}</h3>
              <p>Total Pacientes</p>
            </div>
            <div style={styles.statCard}>
              <h3>{dashboard.estadisticas.pacientes_nuevos}</h3>
              <p>Nuevos Hoy</p>
            </div>
            <div style={styles.statCard}>
              <h3>{dashboard.estadisticas.citas_hoy}</h3>
              <p>Citas Hoy</p>
            </div>
            <div style={styles.statCard}>
              <h3>${dashboard.estadisticas.ingresos_mes}</h3>
              <p>Ingresos Mes</p>
            </div>
          </div>

          <h3>Pacientes Pendientes de Contacto</h3>
          <div style={styles.patientsList}>
            {dashboard.pacientes_pendientes.map((p: any) => (
              <div key={p.id} style={styles.patientCard}>
                <p>
                  <strong>{p.nombre}</strong> ({p.edad} años)
                </p>
                <p>📱 {p.whatsapp}</p>
                <p>🎯 {p.tratamiento}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Agenda */}
      {activeTab === 'agenda' && (
        <div style={styles.tabContent}>
          <h3>Nueva Cita</h3>
          <input
            type="text"
            placeholder="ID del Paciente"
            value={newAppointment.paciente_id}
            onChange={(e) => setNewAppointment({ ...newAppointment, paciente_id: e.target.value })}
            style={styles.input}
          />
          <input
            type="date"
            value={newAppointment.fecha}
            onChange={(e) => setNewAppointment({ ...newAppointment, fecha: e.target.value })}
            style={styles.input}
          />
          <input
            type="time"
            value={newAppointment.hora}
            onChange={(e) => setNewAppointment({ ...newAppointment, hora: e.target.value })}
            style={styles.input}
          />
          <button onClick={handleCreateAppointment} style={styles.btnSubmit}>
            Agendar Cita
          </button>
        </div>
      )}

      {/* Pagos */}
      {activeTab === 'pagos' && (
        <div style={styles.tabContent}>
          <h3>Registrar Pago</h3>
          <input
            type="text"
            placeholder="ID del Paciente"
            value={newPayment.paciente_id}
            onChange={(e) => setNewPayment({ ...newPayment, paciente_id: e.target.value })}
            style={styles.input}
          />
          <input
            type="number"
            placeholder="Monto"
            value={newPayment.monto}
            onChange={(e) => setNewPayment({ ...newPayment, monto: parseFloat(e.target.value) })}
            style={styles.input}
          />
          <select
            value={newPayment.tipo_pago}
            onChange={(e) => setNewPayment({ ...newPayment, tipo_pago: e.target.value })}
            style={styles.select}
          >
            <option value="efectivo">Efectivo</option>
            <option value="tarjeta">Tarjeta</option>
            <option value="transferencia">Transferencia</option>
          </select>
          <button onClick={handleRegisterPayment} style={styles.btnSubmit}>
            Registrar Pago
          </button>
        </div>
      )}
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// PORTAL 3: DR. TORRES (CLÍNICO)
// ═══════════════════════════════════════════════════════════════

export const DoctorPortal = () => {
  const [token, setToken] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [note, setNote] = useState('');

  const handleLogin = async () => {
    try {
      const response = await fetch('/api/doctor/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'dr.torres@uroadvance.local',
          password: 'doctor123',
        }),
      });
      const data = await response.json();
      setToken(data.token);
      fetchDashboard(data.token);
    } catch (error) {
      alert('Error al iniciar sesión');
    }
  };

  const fetchDashboard = async (authToken: string) => {
    try {
      const response = await fetch('/api/doctor/dashboard', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await response.json();
      setDashboard(data);
    } catch (error) {
      alert('Error al cargar dashboard');
    }
  };

  const handleAddNote = async () => {
    if (!selectedPatient || !note) return;

    try {
      const response = await fetch(`/api/doctor/patient/${selectedPatient.id}/note`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          contenido: note,
          tipo: 'evaluacion',
        }),
      });
      const data = await response.json();
      if (data.success) {
        alert('✓ Nota agregada');
        setNote('');
      }
    } catch (error) {
      alert('Error al agregar nota');
    }
  };

  if (!token) {
    return (
      <div style={styles.loginContainer}>
        <h1>🏥 DR. ESTEBAN TORRES - Portal Clínico</h1>
        <button onClick={handleLogin} style={styles.btnSubmit}>
          Iniciar Sesión
        </button>
      </div>
    );
  }

  return (
    <div style={styles.doctorContainer}>
      <div style={styles.adminHeader}>
        <h1>👨‍⚕️ Dr. Esteban Torres - Portal Clínico</h1>
        <button onClick={() => setToken(null)} style={styles.btnLogout}>
          Cerrar Sesión
        </button>
      </div>

      {dashboard && (
        <div>
          <div style={styles.statsGrid}>
            <div style={styles.statCard}>
              <h3>{dashboard.total_pacientes}</h3>
              <p>Total Pacientes</p>
            </div>
            <div style={styles.statCard}>
              <h3>{dashboard.pacientes_contactados}</h3>
              <p>Contactados</p>
            </div>
            <div style={styles.statCard}>
              <h3>{dashboard.proximas_citas.length}</h3>
              <p>Próximas Citas</p>
            </div>
            <div style={styles.statCard}>
              <h3>{dashboard.pacientes_criticos.length}</h3>
              <p>Críticos</p>
            </div>
          </div>

          {!selectedPatient ? (
            <div>
              <h3>Próximas Citas</h3>
              <div style={styles.citasList}>
                {dashboard.proximas_citas.map((c: any) => (
                  <div key={c.id} style={styles.citaCard}>
                    <p>
                      <strong>{c.fecha}</strong> a las {c.hora}
                    </p>
                    <p>{c.tipo_consulta}</p>
                    <button
                      onClick={() => setSelectedPatient(c)}
                      style={styles.btnSecondary}
                    >
                      Ver Detalles
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div style={styles.patientDetail}>
              <button onClick={() => setSelectedPatient(null)} style={styles.btnBack}>
                ← Volver
              </button>
              <h2>{selectedPatient.nombre}</h2>
              {selectedPatient.firma_base64 && (
                <div>
                  <h4>Firma Digitalizada:</h4>
                  <img
                    src={selectedPatient.firma_base64}
                    alt="firma"
                    style={{ maxWidth: '300px', border: '1px solid #ccc' }}
                  />
                </div>
              )}
              <h4>Agregar Nota Clínica:</h4>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Escribir evaluación clínica..."
                style={{ ...styles.textarea, width: '100%', minHeight: '100px' }}
              />
              <button onClick={handleAddNote} style={styles.btnSubmit}>
                Guardar Nota
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// ESTILOS
// ═══════════════════════════════════════════════════════════════
const styles = {
  container: {
    maxWidth: '600px',
    margin: '0 auto',
    padding: '20px',
    backgroundColor: '#f5f3ee',
    borderRadius: '8px',
    fontFamily: 'Arial, sans-serif',
  },
  header: {
    textAlign: 'center' as const,
    marginBottom: '30px',
    borderBottom: '2px solid #7EC850',
    paddingBottom: '15px',
  },
  progressBar: {
    display: 'flex',
    gap: '10px',
    marginBottom: '30px',
    justifyContent: 'space-between',
  },
  progressStep: {
    flex: 1,
    padding: '10px',
    borderRadius: '4px',
    color: 'white',
    textAlign: 'center' as const,
    fontSize: '12px',
    fontWeight: 'bold',
  },
  formStep: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '15px',
  },
  input: {
    padding: '12px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    fontSize: '14px',
  },
  select: {
    padding: '12px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    fontSize: '14px',
  },
  textarea: {
    padding: '12px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    fontSize: '14px',
    fontFamily: 'Arial',
  },
  checkbox: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '14px',
  },
  buttonGroup: {
    display: 'flex',
    gap: '10px',
  },
  btnNext: {
    padding: '12px 24px',
    backgroundColor: '#7EC850',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '16px',
    fontWeight: 'bold',
  },
  btnBack: {
    padding: '12px 24px',
    backgroundColor: '#999',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '14px',
  },
  btnSecondary: {
    padding: '10px 20px',
    backgroundColor: '#C9A96E',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '14px',
  },
  btnSubmit: {
    padding: '12px 24px',
    backgroundColor: '#10b981',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '16px',
    fontWeight: 'bold',
  },
  successBox: {
    backgroundColor: '#d4edda',
    border: '1px solid #c3e6cb',
    color: '#155724',
    padding: '15px',
    borderRadius: '4px',
    textAlign: 'center' as const,
  },
  loginContainer: {
    maxWidth: '400px',
    margin: '100px auto',
    padding: '40px',
    textAlign: 'center' as const,
    backgroundColor: '#f5f3ee',
    borderRadius: '8px',
  },
  adminContainer: {
    padding: '20px',
    maxWidth: '1200px',
    margin: '0 auto',
  },
  adminHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '30px',
    borderBottom: '2px solid #7EC850',
    paddingBottom: '15px',
  },
  btnLogout: {
    padding: '10px 20px',
    backgroundColor: '#e74c3c',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  tabs: {
    display: 'flex',
    gap: '10px',
    marginBottom: '20px',
    borderBottom: '1px solid #ddd',
  },
  tab: {
    padding: '10px 20px',
    backgroundColor: 'transparent',
    border: 'none',
    cursor: 'pointer',
    borderBottom: '2px solid transparent',
    fontSize: '14px',
  },
  tabActive: {
    borderBottom: '2px solid #7EC850',
    fontWeight: 'bold',
  },
  tabContent: {
    padding: '20px',
    backgroundColor: '#f9f9f9',
    borderRadius: '4px',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '15px',
    marginBottom: '30px',
  },
  statCard: {
    padding: '20px',
    backgroundColor: '#e8f5e9',
    border: '1px solid #c8e6c9',
    borderRadius: '4px',
    textAlign: 'center' as const,
  },
  patientsList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '10px',
  },
  patientCard: {
    padding: '15px',
    backgroundColor: 'white',
    border: '1px solid #ddd',
    borderRadius: '4px',
  },
  citasList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '10px',
  },
  citaCard: {
    padding: '15px',
    backgroundColor: 'white',
    border: '1px solid #ddd',
    borderRadius: '4px',
  },
  patientDetail: {
    padding: '20px',
    backgroundColor: 'white',
    borderRadius: '4px',
    border: '1px solid #ddd',
  },
  doctorContainer: {
    padding: '20px',
    maxWidth: '1200px',
    margin: '0 auto',
  },
};
