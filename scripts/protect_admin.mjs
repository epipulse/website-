// Encrypts the admin app (scripts/opportunities_admin_app.html) into docs/opportunities-admin.html
// with the password in the ADMIN_PAGE_PASSWORD environment variable (a GitHub Actions secret).
// The browser decrypts it only when the right password is typed (PBKDF2-SHA256 + AES-256-GCM).
// Without a password the page stays locked and shows a "not set up yet" note.
import {readFileSync, writeFileSync} from 'node:fs';
import {randomBytes, pbkdf2Sync, createCipheriv} from 'node:crypto';

const PAGE = 'docs/opportunities-admin.html';
const APP = 'scripts/opportunities_admin_app.html';
const ITER = 600000;
const pw = process.env.ADMIN_PAGE_PASSWORD || '';
if (pw.length < 10) { console.error('ADMIN_PAGE_PASSWORD is missing or shorter than 10 characters; page left locked.'); process.exit(1); }

const salt = randomBytes(16), iv = randomBytes(12);
const key = pbkdf2Sync(pw, salt, ITER, 32, 'sha256');
const c = createCipheriv('aes-256-gcm', key, iv);
const data = Buffer.concat([c.update(readFileSync(APP, 'utf8'), 'utf8'), c.final(), c.getAuthTag()]);
const box = JSON.stringify({iter: ITER, salt: salt.toString('base64'), iv: iv.toString('base64'), data: data.toString('base64')});

const page = readFileSync(PAGE, 'utf8');
const rx = /(<script id="admin-cipher" type="application\/json">)[\s\S]*?(<\/script>)/;
if (!rx.test(page)) { console.error('cipher slot not found in ' + PAGE); process.exit(1); }
writeFileSync(PAGE, page.replace(rx, (_, a, b) => a + box + b));
console.log('admin page encrypted');
