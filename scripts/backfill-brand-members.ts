import { prisma } from "@/lib/prisma";

async function main() {
  const brandUsers = await prisma.user.findMany({
    where: { userType: "BRAND", brandId: { not: null } },
    select: { id: true, brandId: true, email: true },
  });

  let created = 0;
  for (const user of brandUsers) {
    if (!user.brandId) continue;
    const result = await prisma.brandMember.upsert({
      where: {
        brandId_userId: {
          brandId: user.brandId,
          userId: user.id,
        },
      },
      update: {},
      create: {
        brandId: user.brandId,
        userId: user.id,
        role: "OWNER",
      },
    });
    if (result.createdAt.getTime() === result.updatedAt.getTime()) {
      created += 1;
    }
  }

  console.log(`Backfilled ${created} brand owner memberships.`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
