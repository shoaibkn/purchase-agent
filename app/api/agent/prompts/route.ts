import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const prompts = await prisma.agentPromptTemplate.findMany({
    include: {
      skill: true,
    },
    orderBy: {
      skill: {
        name: "asc",
      },
    },
  });

  return NextResponse.json(prompts);
}
