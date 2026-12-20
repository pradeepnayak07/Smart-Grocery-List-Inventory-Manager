import { cookies } from "next/headers";

const API_BASE_URL = process.env.API_BASE_URL || "http://localhost:3001";

export async function GET(request: Request) {
  const token = (await cookies()).get("accessToken")?.value;

  if (!token) {
    return Response.json(
      { message: "Unauthorized" },
      { status: 401 },
    );
  }

  const incomingUrl = new URL(request.url);
  const targetUrl = `${API_BASE_URL}/receipts${incomingUrl.search}`;

  try {
    const upstream = await fetch(targetUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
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