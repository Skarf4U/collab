import { NextResponse } from "next/server";
import { signIn } from "@/auth";

export async function POST(request: Request) {
  if (process.env.E2E_TEST_MODE !== "true") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = (await request.json()) as {
    email?: string;
    password?: string;
  };

  if (!body.email || !body.password) {
    return NextResponse.json({ error: "Missing credentials." }, { status: 400 });
  }

  await signIn("credentials", {
    email: body.email,
    password: body.password,
    redirect: false,
  });

  return NextResponse.json({ ok: true });
}
