import { cookies } from "next/headers";

const API_BASE_URL = process.env.API_BASE_URL || "http://localhost:3001";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function proxy(request: Request, context: RouteContext) {
  const token = (await cookies()).get("accessToken")?.value;

  if (!token) {
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { path } = await context.params;

  if (!path?.length || path.some((part) => !/^[a-zA-Z0-9-]+$/.test(part))) {
    return Response.json({ message: "Invalid receipt path" }, { status: 400 });
  }

  const incomingUrl = new URL(request.url);
  const targetUrl = `${API_BASE_URL}/receipts/${path.join("/")}${incomingUrl.search}`;
  const method = request.method.toUpperCase();
  const incomingType = request.headers.get("content-type") || "";

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };

  let body: BodyInit | undefined;

  if (!["GET", "HEAD"].includes(method)) {
    if (incomingType.includes("multipart/form-data")) {
      body = await request.formData();
      // Do not set Content-Type: fetch generates the multipart boundary.
    } else {
      body = await request.text();
      if (incomingType) headers["Content-Type"] = incomingType;
    }
  }

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body,
      cache: "no-store",
    });

    const responseBody = await upstream.text();

    return new Response(responseBody || null, {
      status: upstream.status,
      headers: {
        "Content-Type":
          upstream.headers.get("content-type") || "application/json",
      },
    });
  } catch {
    return Response.json(
      { message: "Unable to connect to the API server" },
      { status: 502 },
    );
  }
}

export async function GET(request: Request, context: RouteContext) {
  return proxy(request, context);
}

export async function POST(request: Request, context: RouteContext) {
  return proxy(request, context);
}

export async function PATCH(request: Request, context: RouteContext) {
  return proxy(request, context);
}