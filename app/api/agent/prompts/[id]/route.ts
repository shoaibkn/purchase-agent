import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const updated = await prisma.agentPromptTemplate.update({
      where: { id },
      data: {
        systemPrompt:
          typeof body.systemPrompt === "string" ? body.systemPrompt : undefined,
        userPrompt: typeof body.userPrompt === "string" ? body.userPrompt : undefined,
        outputContract:
          typeof body.outputContract === "string" ? body.outputContract : undefined,
      },
      include: {
        skill: true,
      },
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Failed to update prompt template" }, { status: 500 });
  }
}
