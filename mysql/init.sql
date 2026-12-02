CREATE DATABASE IF NOT EXISTS burrito_party;

USE burrito_party;

CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    choice VARCHAR(100) NOT NULL,
    notes VARCHAR(500) DEFAULT '',
    edit_code_hash CHAR(64) NULL,
    completed TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_customer_name (name)
);
