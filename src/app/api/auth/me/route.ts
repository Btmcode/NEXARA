import { getSessionUser } from "@/lib/auth";
import { apiOk, handleRoute } from "@/lib/api";

export async function GET() {
  return handleRoute(async () => {
    const demoMode = process.env.DEMO_MODE === "true";
    const user = await getSessionUser();
    if (!user) {
      return apiOk({ user: null, demoMode });
    }
    return apiOk({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        status: user.status,
        balance: user.balance,
        apiKey: user.apiKey,
        createdAt: user.createdAt,
      },
      demoMode,
    });
  });
}
