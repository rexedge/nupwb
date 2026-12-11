// Adds an admin, or resets the password of one that already exists.
//   pnpm tsx scripts/set-admin.ts someone@example.com
import "dotenv/config";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { prisma } from "../lib/prisma";
import { hashPassword } from "../lib/auth";

let hide = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hide) process.stdout.write(chunk);
    done();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
const lines = rl[Symbol.asyncIterator]();

async function askHidden(question: string): Promise<string> {
  process.stdout.write(question);
  hide = true;
  const { value } = await lines.next();
  hide = false;
  process.stdout.write("\n");
  return value ?? "";
}

async function main() {
  // The sign-in form lowercases emails, so store them the same way.
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email?.includes("@")) throw new Error("Give an email: pnpm tsx scripts/set-admin.ts someone@example.com");

  console.log(`Database: ${new URL(process.env.DATABASE_URL!).hostname}`);
  const existing = await prisma.admin.findUnique({ where: { email } });
  console.log(existing ? `Resetting the password for ${email}` : `Creating admin ${email}`);

  const password = await askHidden("New password (at least 8 characters): ");
  if (password.length < 8) throw new Error("Password must be at least 8 characters. Nothing was changed.");
  if ((await askHidden("Type it again: ")) !== password) throw new Error("The passwords don't match. Nothing was changed.");

  const passwordHash = hashPassword(password);
  await prisma.admin.upsert({ where: { email }, update: { passwordHash }, create: { email, passwordHash } });
  console.log("Done. You can sign in now.");
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    rl.close();
    await prisma.$disconnect();
  });
