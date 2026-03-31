import express, { Request, Response } from 'express';
import cors from 'cors';
import pool from './db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Sirve el frontend estático desde ../frontend
app.use(express.static('../frontend'));

// ── Tipos ───────────────────────────────────────────────────────────────────
interface Usuario extends RowDataPacket {
  id: number;
  usuario: string;
  bloqueado: string;
  apellido: string;
  nombre: string;
}

// ── LOGIN ────────────────────────────────────────────────────────────────────
// GET /tp1/login?user=xxx&pass=yyy
app.get('/tp1/login', async (req: Request, res: Response) => {
  const { user, pass } = req.query as { user?: string; pass?: string };

  if (!user || !pass) {
    return res.json({ respuesta: 'ERROR', mje: 'Debe ingresar usuario y clave' });
  }

  try {
    const [rows] = await pool.query<Usuario[]>(
      'SELECT * FROM usuarios_utn WHERE usuario = ? AND clave = ?',
      [user, pass]
    );

    if (rows.length === 0) {
      return res.json({
        respuesta: 'ERROR',
        mje: 'Ingreso Invalido, usuario y/o clave incorrecta',
      });
    }

    const u = rows[0];
    if (u.bloqueado === 'Y') {
      return res.json({
        respuesta: 'ERROR',
        mje: `Ingreso Invalido, el usuario ${u.usuario} se encuentra bloqueado`,
      });
    }

    return res.json({
      respuesta: 'OK',
      mje: `Ingreso Valido. Usuario ${u.usuario}`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return res.json({ respuesta: 'ERROR', mje: `Error en servidor: ${msg}` });
  }
});

// ── LISTA ────────────────────────────────────────────────────────────────────
// GET /tp/lista?action=BUSCAR[&usuario=xx]
// GET /tp/lista?action=BLOQUEAR&idUser=XX&estado=Y|N
app.get('/tp/lista', async (req: Request, res: Response) => {
  const { action, usuario, idUser, estado } = req.query as {
    action?: string;
    usuario?: string;
    idUser?: string;
    estado?: string;
  };

  // ── BUSCAR ────────────────────────────────────────────────────────────────
  if (action === 'BUSCAR') {
    try {
      let rows: Usuario[];

      if (usuario && usuario.trim() !== '') {
        const like = `%${usuario}%`;
        [rows] = await pool.query<Usuario[]>(
          'SELECT id, usuario, bloqueado, apellido, nombre FROM usuarios_utn WHERE usuario LIKE ?',
          [like]
        );
      } else {
        [rows] = await pool.query<Usuario[]>(
          'SELECT id, usuario, bloqueado, apellido, nombre FROM usuarios_utn ORDER BY apellido'
        );
      }

      return res.json(rows);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.json({ respuesta: 'ERROR', mje: msg });
    }
  }

  // ── BLOQUEAR / DESBLOQUEAR ────────────────────────────────────────────────
  if (action === 'BLOQUEAR') {
    if (!idUser || !estado) {
      return res.json({ respuesta: 'ERROR', mje: 'Faltan parámetros idUser o estado' });
    }
    if (estado !== 'Y' && estado !== 'N') {
      return res.json({ respuesta: 'ERROR', mje: 'Estado debe ser Y o N' });
    }

    try {
      const [result] = await pool.query<ResultSetHeader>(
        'UPDATE usuarios_utn SET bloqueado = ? WHERE id = ?',
        [estado, idUser]
      );

      if (result.affectedRows === 0) {
        return res.json({ respuesta: 'ERROR', mje: `Usuario con id ${idUser} no encontrado` });
      }

      return res.json({ respuesta: 'OK', mje: 'Bloqueo Exitoso' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.json({ respuesta: 'ERROR', mje: msg });
    }
  }

  // action desconocida
  return res.json({ respuesta: 'ERROR', mje: `Acción desconocida: ${action}` });
});

// ── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅  Servidor corriendo en http://localhost:${PORT}`);
  console.log(`   Login : http://localhost:${PORT}/tp1/login?user=admin&pass=admin123`);
  console.log(`   Lista : http://localhost:${PORT}/tp/lista?action=BUSCAR`);
});