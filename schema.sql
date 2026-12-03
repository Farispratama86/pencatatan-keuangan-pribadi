USE test;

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
);

ALTER TABLE transactions MODIFY COLUMN type ENUM('keluar', 'masuk', 'pindah') NOT NULL;
ALTER TABLE transactions ADD COLUMN category VARCHAR(60) NOT NULL DEFAULT 'Lainnya';
ALTER TABLE transactions ADD COLUMN to_payment_method VARCHAR(30) NOT NULL DEFAULT '';
ALTER TABLE transactions ADD COLUMN recurring_id VARCHAR(100) NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS monthly_budgets (
  month_key VARCHAR(7) PRIMARY KEY,
  budget_amount BIGINT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);