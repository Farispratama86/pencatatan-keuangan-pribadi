import { connect } from '@tidbcloud/serverless';
import { requireOwnerAccess } from './_auth.js';

async function ensureBudgetsTable(conn) {
  try {
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS monthly_budgets (
        month_key VARCHAR(7) PRIMARY KEY,
        budget_amount BIGINT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
  } catch {
    // Abaikan jika user DB tidak memiliki izin DDL (mis. tabel sudah dibuat via SQL Editor)
  }
}

export default async function handler(req, res) {
  if (!process.env.DATABASE_URL) {
    return res.status(500).json({
      error: 'DATABASE_URL belum diatur di Environment Variables.',
    });
  }

  if (!requireOwnerAccess(req, res)) {
    return;
  }

  const conn = connect({ url: process.env.DATABASE_URL });

  try {
    await ensureBudgetsTable(conn);

    if (req.method === 'GET') {
      const rows = await conn.execute(
        'SELECT month_key, budget_amount FROM monthly_budgets ORDER BY month_key DESC'
      );
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const { month_key, budget_amount } = body || {};
      const amount = Number(budget_amount);

      if (!month_key || !/^\d{4}-\d{2}$/.test(month_key) || !Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({ error: 'Data budget bulanan tidak valid.' });
      }

      await conn.execute(
        `INSERT INTO monthly_budgets (month_key, budget_amount)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE budget_amount = VALUES(budget_amount)`,
        [month_key, Math.round(amount)]
      );
      return res.status(200).json({ success: true });
    }

    if (req.method === 'DELETE') {
      const { month_key } = req.query;
      if (!month_key) {
        return res.status(400).json({ error: 'Parameter month_key wajib diisi.' });
      }
      await conn.execute('DELETE FROM monthly_budgets WHERE month_key = ?', [month_key]);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('TiDB Budget Error:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  }
}
