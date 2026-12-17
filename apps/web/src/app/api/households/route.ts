import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const API_BASE_URL = process.env.API_BASE_URL;

async function getToken() {
  return (await cookies()).get("accessToken")?.value;
}

export async function GET() {
  try {
    const token = await getToken();

    if (!token) {
      return NextResponse.json(
        { message: "Please login first." },
        { status: 401 },
      );
    }

    if (!API_BASE_URL) {
      return NextResponse.json(
        { message: "API server configuration is missing." },
        { status: 500 },
      );
    }

    const response = await fetch(
      `${API_BASE_URL.replace(/\/$/, "")}/households`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
    );

    const data = await response.json();

    return NextResponse.json(data, {
      status: response.status,
    });
  } catch {
    return NextResponse.json(
      { message: "Unable to connect to the server." },
      { status: 503 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = await getToken();

    if (!token) {
      return NextResponse.json(
        { message: "Please login to create a household." },
        { status: 401 },
      );
    }

    if (!API_BASE_URL) {
      return NextResponse.json(
        { message: "API server configuration is missing." },
        { status: 500 },
      );
    }

    const body = await request.json();

    const response = await fetch(
      `${API_BASE_URL.replace(/\/$/, "")}/households`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
      },
    );

    const data = await response.json();

    return NextResponse.json(data, {
      status: response.status,
    });
  } catch {
    return NextResponse.json(
      { message: "Unable to connect to the server." },
      { status: 503 },
    );
  }
}