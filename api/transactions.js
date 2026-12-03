import { connect } from '@tidbcloud/serverless';
import { requireOwnerAccess } from './_auth.js';

let schemaMigrated = false;

async function ensureTransactionsSchema(conn) {
  if (schemaMigrated) return;

  try {
    await conn.execute(`
      CREATE TABLE IF NOT EXISTS transactions (
        id VARCHAR(100) PRIMARY KEY,
        type ENUM('keluar', 'masuk', 'pindah') NOT NULL,
        amount BIGINT NOT NULL,
        category VARCHAR(60) NOT NULL DEFAULT 'Lainnya',
        note TEXT NOT NULL,
        payment_method ENUM('Cash', 'QRIS', 'Transfer Bank') NOT NULL,
        to_payment_method VARCHAR(30) NOT NULL DEFAULT '',
        date_key VARCHAR(10) NOT NULL,
        time_str VARCHAR(10) NOT NULL,
        receipt_url LONGTEXT,
        recurring_id VARCHAR(100) NOT NULL DEFAULT '',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_date_key (date_key)
      )
    `);
  } catch {
    // Abaikan jika user DB tidak memiliki izin DDL (mis. tabel sudah dibuat via SQL Editor)
  }

  const alterStatements = [
    `ALTER TABLE transactions MODIFY COLUMN type ENUM('keluar', 'masuk', 'pindah') NOT NULL`,
    `ALTER TABLE transactions ADD COLUMN category VARCHAR(60) NOT NULL DEFAULT 'Lainnya'`,
    `ALTER TABLE transactions ADD COLUMN to_payment_method VARCHAR(30) NOT NULL DEFAULT ''`,
    `ALTER TABLE transactions ADD COLUMN recurring_id VARCHAR(100) NOT NULL DEFAULT ''`,
  ];

  for (const sql of alterStatements) {
    try {
      await conn.execute(sql);
    } catch {
      // Ignore if column already exists or DDL permission is restricted
    }
  }

  schemaMigrated = true;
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
    await ensureTransactionsSchema(conn);

    if (req.method === 'GET') {
      const rows = await conn.execute(
        'SELECT * FROM transactions ORDER BY date_key DESC, time_str DESC, created_at DESC'
      );
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const {
        id,
        type,
        amount,
        category,
        note,
        payment_method,
        to_payment_method,
        date_key,
        time_str,
        receipt_url,
        recurring_id,
      } = body;

      if (!id || !type || !amount || !note || !payment_method || !date_key || !time_str) {
        return res.status(400).json({ error: 'Data transaksi tidak lengkap.' });
      }

      try {
        await conn.execute(
          `INSERT INTO transactions
           (id, type, amount, category, note, payment_method, to_payment_method, date_key, time_str, receipt_url, recurring_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             type = VALUES(type),
             amount = VALUES(amount),
             category = VALUES(category),
             note = VALUES(note),
             payment_method = VALUES(payment_method),
             to_payment_method = VALUES(to_payment_method),
             date_key = VALUES(date_key),
             time_str = VALUES(time_str),
             receipt_url = VALUES(receipt_url),
             recurring_id = VALUES(recurring_id)`,
          [
            id,
            type,
            amount,
            category || 'Lainnya',
            note,
            payment_method,
            to_payment_method || '',
            date_key,
            time_str,
            receipt_url || '',
            recurring_id || '',
          ]
        );
      } catch (insertErr) {
        if (String(insertErr?.message || '').includes('Unknown column')) {
          await conn.execute(
            `INSERT INTO transactions (id, type, amount, note, payment_method, date_key, time_str, receipt_url)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               type = VALUES(type),
               amount = VALUES(amount),
               note = VALUES(note),
               payment_method = VALUES(payment_method),
               date_key = VALUES(date_key),
               time_str = VALUES(time_str),
               receipt_url = VALUES(receipt_url)`,
            [id, type, amount, note, payment_method, date_key, time_str, receipt_url || '']
          );
        } else {
          throw insertErr;
        }
      }
      return res.status(201).json({ success: true });
    }

    if (req.method === 'PUT') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const {
        id,
        type,
        amount,
        category,
        note,
        payment_method,
        to_payment_method,
        date_key,
        time_str,
        receipt_url,
        recurring_id,
      } = body;

      if (!id || !type || !amount || !note || !payment_method || !date_key || !time_str) {
        return res.status(400).json({ error: 'Data transaksi tidak lengkap.' });
      }

      try {
        await conn.execute(
          `UPDATE transactions
           SET type = ?, amount = ?, category = ?, note = ?, payment_method = ?,
               to_payment_method = ?, date_key = ?, time_str = ?, receipt_url = ?, recurring_id = ?
           WHERE id = ?`,
          [
            type,
            amount,
            category || 'Lainnya',
            note,
            payment_method,
            to_payment_method || '',
            date_key,
            time_str,
            receipt_url || '',
            recurring_id || '',
            id,
          ]
        );
      } catch (updateErr) {
        if (String(updateErr?.message || '').includes('Unknown column')) {
          await conn.execute(
            `UPDATE transactions
             SET type = ?, amount = ?, note = ?, payment_method = ?, date_key = ?, time_str = ?, receipt_url = ?
             WHERE id = ?`,
            [type, amount, note, payment_method, date_key, time_str, receipt_url || '', id]
          );
        } else {
          throw updateErr;
        }
      }
      return res.status(200).json({ success: true });
    }

    if (req.method === 'DELETE') {
      const { id } = req.query;
      if (!id) {
        return res.status(400).json({ error: 'Parameter id wajib diisi.' });
      }
      await conn.execute('DELETE FROM transactions WHERE id = ?', [id]);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('TiDB Error:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  }
}
