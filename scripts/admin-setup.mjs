// npm run admin:setup — asks for a new admin password and prints the two Netlify variables.
// Nothing is saved or sent anywhere; only a hash of the password is ever stored.
import { randomBytes, scryptSync } from 'node:crypto';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

// Typed characters go to this stream, which drops them, so the password never shows on screen.
const rl = createInterface({ input: process.stdin, output: new Writable({ write: (_c, _e, done) => done() }), terminal: true });
const ask = (question) =>
  new Promise((done) => {
    process.stdout.write(question);
    rl.question('', (answer) => {
      process.stdout.write('\n');
      done(answer);
    });
  });
const stop = (why) => {
  console.log(`${why} Nothing was changed.`);
  process.exit(1);
};

const password = await ask('New admin password (at least 12 characters, not shown): ');
if (password.length < 12) stop('Too short.');
if ((await ask('Type it again: ')) !== password) stop('The two passwords differ.');
rl.close();

const salt = randomBytes(16).toString('hex');
console.log('\nAdd these two variables in Netlify > Project configuration > Environment variables:\n');
console.log(`ADMIN_PASSWORD_HASH=scrypt:${salt}:${scryptSync(password, salt, 64).toString('hex')}`);
console.log(`ADMIN_SESSION_SECRET=${randomBytes(32).toString('hex')}\n`);
