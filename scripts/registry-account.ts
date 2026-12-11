// Registry accounts are managed only from here, by whoever runs the server: nobody in
// the app manages accounts at their own level. Every change is recorded with no actor,
// which the Accounts page shows as "the setup script".
//
//   npm run account -- create "Sarah Mitchell" registry@uni.example
//   npm run account -- reset registry@uni.example
//   npm run account -- deactivate registry@uni.example
//   npm run account -- reactivate registry@uni.example
//
// Temporary passwords are printed once; the person must choose their own at sign-in.

import "dotenv/config";
import {
  createStaffAccount,
  resetStaffPassword,
  setStaffAccountActive,
  SETUP,
} from "@/features/accounts/service";
import { staffAccountSchema } from "@/features/auth/schemas";
import { errorResponse } from "@/lib/api";
import { db } from "@/lib/db";

const USAGE = `Usage:
  npm run account -- create "<name>" <email>
  npm run account -- reset <email>
  npm run account -- deactivate <email>
  npm run account -- reactivate <email>`;

async function registryUserId(email: string) {
  const user = await db.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, role: true },
  });
  if (!user || user.role !== "REGISTRY") {
    throw new Error(`No Registry account with the email ${email}.`);
  }
  return user.id;
}

async function main(command?: string, ...args: string[]) {
  if (command === "create" && args.length === 2) {
    const input = staffAccountSchema.parse({ name: args[0], email: args[1] });
    const user = await createStaffAccount(input, "REGISTRY", SETUP);
    console.log(`Created ${user.email}. Temporary password: ${user.temporaryPassword}`);
  } else if (command === "reset" && args.length === 1) {
    const { temporaryPassword } = await resetStaffPassword(await registryUserId(args[0]), SETUP);
    console.log(`Signed out everywhere. Temporary password: ${temporaryPassword}`);
  } else if ((command === "deactivate" || command === "reactivate") && args.length === 1) {
    await setStaffAccountActive(await registryUserId(args[0]), command === "reactivate", SETUP);
    console.log(command === "reactivate" ? "Reactivated." : "Deactivated and signed out.");
  } else {
    console.error(USAGE);
    process.exitCode = 1;
  }
}

main(...process.argv.slice(2))
  .catch(async (error: unknown) => {
    // The same plain messages the API gives (e.g. a duplicate email). errorResponse logs
    // anything unexpected in full itself.
    const response = errorResponse(error);
    const { error: body } = await response.json();
    if (response.status !== 500) console.error(body.fields ?? body.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
