import { cookies } from "next/headers";

const API_BASE_URL = process.env.API_BASE_URL || "http://localhost:3001";

type RouteContext = {
  params: Promise<{ barcode: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const token = (await cookies()).get("accessToken")?.value;

  if (!token) {
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { barcode } = await context.params;

  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(barcode)) {
    return Response.json({ message: "Invalid barcode format" }, { status: 400 });
  }

  try {
    const upstream = await fetch(
      `${API_BASE_URL}/products/barcode/${encodeURIComponent(barcode)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      },
    );

    const body = await upstream.text();

    return new Response(body || null, {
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