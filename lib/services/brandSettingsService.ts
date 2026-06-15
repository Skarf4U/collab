import { prisma } from "@/lib/prisma";

export type BrandSettings = {
  companyName: string;
  slug: string;
};

export async function getBrandSettings(
  brandId: string,
): Promise<BrandSettings | null> {
  return prisma.brand.findUnique({
    where: { id: brandId },
    select: { companyName: true, slug: true },
  });
}

export type UpdateResult = { ok: true } | { ok: false; error: string };

export async function updateUserDisplayName(
  userId: string,
  name: string,
): Promise<UpdateResult> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.userType !== "BRAND") {
    return { ok: false, error: "Account not found." };
  }

  await prisma.user.update({
    where: { id: userId },
    data: { name: name.trim() },
  });

  return { ok: true };
}

export async function updateBrandCompanyName(
  brandId: string,
  companyName: string,
): Promise<UpdateResult> {
  const brand = await prisma.brand.findUnique({ where: { id: brandId } });
  if (!brand) {
    return { ok: false, error: "Brand not found." };
  }

  await prisma.brand.update({
    where: { id: brandId },
    data: { companyName: companyName.trim() },
  });

  return { ok: true };
}
