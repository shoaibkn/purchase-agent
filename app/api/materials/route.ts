import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { materialSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams.get("search")?.trim();
  const category = request.nextUrl.searchParams.get("category")?.trim();

  const materials = await prisma.material.findMany({
    where: {
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { sku: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(category ? { category: { equals: category, mode: "insensitive" } } : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(materials);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = materialSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const material = await prisma.material.create({
      data: {
        ...parsed.data,
        unitCost: parsed.data.unitCost,
      },
    });

    return NextResponse.json(material, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create material" }, { status: 500 });
  }
}
