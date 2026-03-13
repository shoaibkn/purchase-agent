import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const existing = await prisma.agentPromptTemplate.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json({ error: "Prompt template not found" }, { status: 404 });
    }

    const updated = await prisma.agentPromptTemplate.update({
      where: { id },
      data: {
        systemPrompt: existing.defaultSystemPrompt,
        userPrompt: existing.defaultUserPrompt,
        outputContract: existing.defaultOutputContract,
      },
      include: {
        skill: true,
      },
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Failed to reset prompt template" }, { status: 500 });
  }
}
