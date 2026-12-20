import { cookies } from "next/headers";

const API_BASE_URL = process.env.API_BASE_URL || "http://localhost:3001";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const token = (await cookies()).get("accessToken")?.value;

  if (!token) {
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { path } = await context.params;

  if (
    !Array.isArray(path) ||
    path.length === 0 ||
    path.some((part) => !part || part === "." || part === "..")
  ) {
    return Response.json({ message: "Invalid notification path" }, { status: 400 });
  }

  const safePath = path.map((part) => encodeURIComponent(part)).join("/");
  const targetUrl = `${API_BASE_URL.replace(/\/$/, "")}/notifications/${safePath}`;

  try {
    const upstream = await fetch(targetUrl, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const body = await upstream.text();

    return new Response(body || null, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "application/json",
      },
    });
  } catch {
    return Response.json(
      { message: "Unable to connect to the API server" },
      { status: 502 },
    );
  }
}