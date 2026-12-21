import { prisma } from "./config/prisma.ts";

async function main() {
  const email = "arbiyanurain@gmail.com";

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new Error(
      "Admin account not found. Please sign up with this email first."
    );
  }

  const updatedUser = await prisma.user.update({
    where: { email },
    data: { role: "ADMIN" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  console.log("Administrator role assigned successfully!");
  console.log(updatedUser);
}

main()
  .catch((error) => {
    console.error("Admin promotion failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });