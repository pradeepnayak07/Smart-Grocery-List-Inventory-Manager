import { cookies } from "next/headers";

const API_BASE_URL = process.env.API_BASE_URL || "http://localhost:3001";

async function proxy(request: Request) {
  const token = (await cookies()).get("accessToken")?.value;

  if (!token) {
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  }

  try {
    const incomingUrl = new URL(request.url);
    const target = `${API_BASE_URL.replace(/\/$/, "")}/recipes${incomingUrl.search}`;

    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
    };

    const contentType = request.headers.get("content-type");
    if (contentType) headers["Content-Type"] = contentType;

    const response = await fetch(target, {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method)
        ? undefined
        : await request.text(),
      cache: "no-store",
    });

    return new Response(await response.text(), {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") || "application/json",
      },
    });
  } catch {
    return Response.json(
      { message: "Unable to connect to the API server." },
      { status: 502 },
    );
  }
}

export async function GET(request: Request) {
  return proxy(request);
}

export async function POST(request: Request) {
  return proxy(request);
}