# BrickBox

## Description

BrickBox is a full-stack web application for keeping track of a LEGO® piece collection.
Each piece type gets its own "box" that shows the piece's picture, name, design ID, system and
category, the amount owned in each color, and the total. Users can add their own name for a piece
(alias) and comments.

Features:

- Create an account, log in and log out (JWT authentication)
- Add, view, edit and delete boxes (full CRUD)
- Search the catalog of 64,955 pieces by name or design ID
- Search, filter (by system) and sort your inventory
- Detailed and compact views
- Account settings to allow users to change username, change password, export the inventory as a CSV file
- Responsive design for computers and phones

Built with HTML, CSS and JavaScript (frontend), Node.js with Express (REST API) and MySQL 8
(database). Deployed on Railway.

## Requirements

- [Node.js](https://nodejs.org/) 20 or newer
- [MySQL](https://dev.mysql.com/downloads/) 8
- Git

The frontend is plain HTML, CSS and JavaScript, it has no packages or build step.

## Installation

```bash
git clone https://github.com/frightbotV2/BrickBox.git
cd BrickBox/backend
npm install
```

`npm install` is only needed in the `backend` folder.

### Database

1. Create the database and its tables by running `database/brickbox_mysql.sql`
   (in MySQL Workbench, or from the main folder: `mysql -u root -p < database/brickbox_mysql.sql`).
2. The piece catalog (colors, categories and parts) comes from
   [Rebrickable's](https://rebrickable.com/downloads/) downloadable CSV files and is not included
   in this repository. To see BrickBox with its full catalog, use the [live demo](#live-demo).

The tables are described in `database/brickbox_data_dictionary.md`.

## Configuration

The server reads its settings from a `.env` file in the `backend` folder.
In the `backend` folder, copy the example file and fill in the values:

```bash
cp .env.example .env           
```

| Variable | Description |
|---|---|
| `PORT` | Port the server listens on (default: 3000) |
| `DB_HOST` | MySQL server address |
| `DB_PORT` | MySQL port (default: 3306) |
| `DB_USER` | MySQL user |
| `DB_PASSWORD` | MySQL password |
| `DB_NAME` | Database name (`brickbox`) |
| `JWT_SECRET` | Long random text used to sign login tokens |

To create a `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`.env` is never uploaded to GitHub. On Railway, the same settings are set in the service's
Variables tab.

## Running

From the `backend` folder:

```bash
npm start
```

(or `npm start` from the main folder). Then open <http://localhost:3000>.

The server sends both the API (`/api/...`) and the website, so only one command is needed.
To check that both server and database are connected, open <http://localhost:3000/api/health>.

## Project Structure

```
BrickBox/                            main folder
├── backend/                         the server, REST API, also sends the website
│   ├── middleware/                  code that runs before protected routes
│   │   └── auth.js                  login check: rejects missing, forged or expired tokens
│   ├── routes/                      API routes, one file per group
│   │   ├── auth.js                  register, log in, change username/password
│   │   ├── inventory.js             the user's boxes: create, read, update, delete
│   │   ├── parts.js                 piece catalog search
│   │   └── colors.js                list of colors
│   ├── utils/                       small shared helpers
│   │   └── sql.js                   search helpers ("2x4" also finds "2 x 4")
│   ├── db.js                        connection to MySQL, shared by every route
│   ├── server.js                    starts the server; API + website
│   ├── package.json                 server packages and start command
│   ├── package-lock.json            exact versions of the installed packages
│   └── .env.example                 settings template
├── database/                        database files
│   ├── brickbox_mysql.sql           database creation script
│   └── brickbox_data_dictionary.md  every table and column explained
├── frontend/                        the website; plain HTML, CSS and JavaScript
│   ├── css/                         page styles
│   │   ├── theme.css                every color, shape and main size of the site
│   │   ├── style.css                shared by every page; background, banner, panels, buttons, pop-ups
│   │   ├── home.css                 main page layout
│   │   ├── inventory.css            inventory page; toolbar and grid of boxes
│   │   ├── register-piece.css       add/edit page layout
│   │   └── brickbox.css             the look of a brick box, color squares, "No image"
│   ├── js/                          page scripts
│   │   ├── auth.js                  keeps the login token; sends users to the right page
│   │   ├── api.js                   sends every request to the API, the other scripts go through it
│   │   ├── common.js                shared helpers: colors, piece pictures, banner, search-while-typing
│   │   ├── brickbox.js              draws a BrickBox (Detailed or Compact)
│   │   ├── account-settings.js      Account Settings pop-up
│   │   ├── index.js                 main page; login and Create Account pop-up
│   │   ├── samples.js               main page; scrolling sample boxes
│   │   ├── inventory.js             inventory page; loading, search, view toggle, filter
│   │   └── register-piece.js        add/edit page; catalog search, colors, save, delete
│   ├── index.html                   main page; login, create account, sample boxes
│   ├── inventory.html               the user's boxes
│   ├── register-piece.html          add or edit a piece
│   └── 404.html                     page not found
├── .editorconfig                    editor settings (UTF-8, 2-space indent)
├── .gitattributes                   how Git treats text and binary files (line endings)
├── .gitignore                       files Git never uploads (.env, node_modules)
├── package.json                     tells Railway to install and start the server in backend/
└── README.md                        this file
```

## Live Demo

https://brickbox.up.railway.app/

Hosted on Railway. Every push to the `main` branch redeploys the site automatically.

## Credits

Piece data and images courtesy of [Rebrickable](https://rebrickable.com).
Piece images are rendered from [The LDraw Parts Library](https://www.ldraw.org).

LEGO® is a trademark of the LEGO Group of companies, which does not sponsor, authorize or endorse
this site.