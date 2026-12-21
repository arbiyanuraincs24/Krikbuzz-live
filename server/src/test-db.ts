import { prisma } from "./config/prisma.ts";

async function main() {
  await prisma.$connect();

  const users = await prisma.user.count();
  const matches = await prisma.match.count();

  console.log("Neon database connected!");
  console.log("Users:", users);
  console.log("Matches:", matches);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  }); 