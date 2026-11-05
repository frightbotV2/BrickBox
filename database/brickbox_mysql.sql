-- BrickBox database creation script (MySQL 8)
-- Run in MySQL Workbench or: mysql -u root -p < brickbox_mysql.sql
--
-- NOTE: this script builds the structure only. The colors, categories and
-- parts tables are filled from Rebrickable's CSV files
-- (colors.csv, part_categories.csv, parts.csv) after the tables exist.

CREATE DATABASE IF NOT EXISTS brickbox;
USE brickbox;

-- Drop in reverse dependency order so the script can be re-run
DROP TABLE IF EXISTS inventory_item_colors;
DROP TABLE IF EXISTS inventory_items;
DROP TABLE IF EXISTS parts;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS colors;
DROP TABLE IF EXISTS users;

-- Users -------------------------------------------------------------
CREATE TABLE users (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(30)  NOT NULL UNIQUE,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,          -- hashed by the backend, never plain text
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Colors (ids match Rebrickable's color ids) ------------------------
CREATE TABLE colors (
    id       INT PRIMARY KEY,
    name     VARCHAR(60) NOT NULL,
    rgb      CHAR(6),                              -- hex without '#'
    is_trans VARCHAR(5)                            -- 'True' / 'False' as in the CSV
);

-- Categories (self-reference allows category -> subcategory) --------
CREATE TABLE categories (
    id        INT AUTO_INCREMENT PRIMARY KEY,
    name      VARCHAR(100) NOT NULL,
    parent_id INT NULL,
    FOREIGN KEY (parent_id) REFERENCES categories(id)
);

-- Parts (Rebrickable catalog + user-created custom parts) -----------
CREATE TABLE parts (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    part_num    VARCHAR(40)  NOT NULL,             -- "Design ID"
    name        VARCHAR(255) NOT NULL,
    part_system VARCHAR(50)  NULL,                 -- "system" is a reserved word in MySQL
    part_type   VARCHAR(50)  NULL,
    category_id INT NOT NULL,
    image_url   TEXT NULL,
    source      ENUM('rebrickable', 'custom') NOT NULL DEFAULT 'rebrickable',
    created_by  INT NULL,                          -- NULL for Rebrickable parts
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- MySQL treats NULLs as distinct in UNIQUE keys, so NULL is mapped to 0
    owner_key   INT AS (IFNULL(created_by, 0)) STORED,
    UNIQUE KEY uq_part_owner (part_num, owner_key),
    FOREIGN KEY (category_id) REFERENCES categories(id),
    FOREIGN KEY (created_by)  REFERENCES users(id)
);

-- Inventory items (one box per piece per user) ----------------------
CREATE TABLE inventory_items (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT NOT NULL,
    part_id    INT NOT NULL,
    alias      VARCHAR(100) NULL,                  -- user nickname for the piece
    comments   TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_part (user_id, part_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (part_id) REFERENCES parts(id)
);

-- Quantity per color for each inventory item ------------------------
CREATE TABLE inventory_item_colors (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    inventory_item_id INT NOT NULL,
    color_id          INT NOT NULL,
    quantity          INT NOT NULL,
    UNIQUE KEY uq_item_color (inventory_item_id, color_id),
    CONSTRAINT chk_quantity CHECK (quantity > 0),
    FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id) ON DELETE CASCADE,
    FOREIGN KEY (color_id) REFERENCES colors(id)
);

-- Special color for pieces with no assigned color -------------------
INSERT INTO colors (id, name, rgb, is_trans)
VALUES (-1, 'Uncategorized', '808080', 'False');
