# BrickBox – Data Dictionary

Database: `brickbox` (MySQL 8). PK = primary key, FK = foreign key, UK = unique key.

## users
Registered people who own inventories.

| Column | Type | Null | Key | Description |
|---|---|---|---|---|
| id | INT AUTO_INCREMENT | No | PK | Unique user id |
| username | VARCHAR(30) | No | UK | Login name |
| email | VARCHAR(255) | No | UK | Email address, used for account recovery |
| password_hash | VARCHAR(255) | No | | Hashed password (never stored in plain text) |
| created_at | TIMESTAMP | No | | Account creation time (default: now) |

## colors
LEGO colors, imported from Rebrickable. Id -1 is a special "Uncategorized" row.

| Column | Type | Null | Key | Description |
|---|---|---|---|---|
| id | INT | No | PK | Rebrickable color id (not auto-generated) |
| name | VARCHAR(60) | No | | Color name |
| rgb | CHAR(6) | Yes | | Hex color code without "#" |
| is_trans | VARCHAR(5) | Yes | | "True" if the color is transparent, otherwise "False" |

## categories
Piece categories, imported from Rebrickable. Supports subcategories through a self-reference.

| Column | Type | Null | Key | Description |
|---|---|---|---|---|
| id | INT AUTO_INCREMENT | No | PK | Category id |
| name | VARCHAR(100) | No | | Category name |
| parent_id | INT | Yes | FK → categories.id | Parent category; empty for top-level categories |

## parts
The piece catalog: Rebrickable parts plus custom parts created by users.

| Column | Type | Null | Key | Description |
|---|---|---|---|---|
| id | INT AUTO_INCREMENT | No | PK | Internal part id |
| part_num | VARCHAR(40) | No | UK (with owner_key) | Design ID of the piece |
| name | VARCHAR(255) | No | | Piece name |
| part_system | VARCHAR(50) | Yes | | LEGO system the piece belongs to |
| part_type | VARCHAR(50) | Yes | | Type of piece |
| category_id | INT | No | FK → categories.id | Category of the piece |
| image_url | TEXT | Yes | | Link to the piece image |
| source | ENUM('rebrickable','custom') | No | | Where the part came from (default: rebrickable) |
| created_by | INT | Yes | FK → users.id | User who created a custom part; empty for Rebrickable parts |
| created_at | TIMESTAMP | No | | Creation time (default: now) |
| owner_key | INT (generated) | No | UK (with part_num) | Equals created_by, or 0 when empty; lets the unique rule work with empty values |

## inventory_items
One "box" on a user's inventory page: one user owning one kind of piece.

| Column | Type | Null | Key | Description |
|---|---|---|---|---|
| id | INT AUTO_INCREMENT | No | PK | Inventory item id |
| user_id | INT | No | FK → users.id, UK (with part_id) | Owner of the box (deleted with the user) |
| part_id | INT | No | FK → parts.id, UK (with user_id) | Piece stored in the box |
| alias | VARCHAR(100) | Yes | | Optional user nickname for the piece |
| comments | TEXT | Yes | | Optional user notes |
| created_at | TIMESTAMP | No | | Creation time (default: now) |
| updated_at | TIMESTAMP | No | | Last change time (updates automatically) |

## inventory_item_colors
How many pieces of each color are in a box.

| Column | Type | Null | Key | Description |
|---|---|---|---|---|
| id | INT AUTO_INCREMENT | No | PK | Row id |
| inventory_item_id | INT | No | FK → inventory_items.id, UK (with color_id) | Box this amount belongs to (deleted with the box) |
| color_id | INT | No | FK → colors.id, UK (with inventory_item_id) | Color of the pieces; -1 means Uncategorized |
| quantity | INT | No | | Number of pieces; must be greater than 0 |

## Relationships

| Relationship | Type | Rule |
|---|---|---|
| users → inventory_items | One to many | Deleting a user deletes their boxes |
| users → parts | One to many (optional) | Only custom parts have a creator |
| categories → parts | One to many | Every part has one category |
| categories → categories | One to many (optional) | Subcategory points to its parent |
| parts → inventory_items | One to many | A part in use cannot be deleted |
| inventory_items → inventory_item_colors | One to many | Deleting a box deletes its color rows |
| colors → inventory_item_colors | One to many | Every amount has one color |

## Relational schema

```
users(id, username, email, password_hash, created_at)
colors(id, name, rgb, is_trans)
categories(id, name, parent_id → categories.id)
parts(id, part_num, name, part_system, part_type, category_id → categories.id,
      image_url, source, created_by → users.id, created_at, owner_key)
inventory_items(id, user_id → users.id, part_id → parts.id, alias, comments,
                created_at, updated_at)
inventory_item_colors(id, inventory_item_id → inventory_items.id,
                      color_id → colors.id, quantity)
```
