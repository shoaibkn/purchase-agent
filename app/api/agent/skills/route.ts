import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const skills = await prisma.agentSkill.findMany({
    orderBy: [{ enabled: "desc" }, { name: "asc" }],
  });

  return NextResponse.json(skills);
}
