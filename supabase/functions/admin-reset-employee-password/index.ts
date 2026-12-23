
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const respond = (body: Record<string, unknown>, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json"
      }
    });

  try {
    if (req.method !== "POST") {
      return respond({ error: "Method not allowed." }, 405);
    }

    const authorization = req.headers.get("Authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return respond({ error: "Authentication required." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return respond({ error: "Server configuration is incomplete." }, 500);
    }

    const token = authorization.replace("Bearer ", "");

    const supabaseUser = createClient(supabaseUrl, anonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`
        }
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    const { data: authData, error: authError } =
      await supabaseUser.auth.getUser();

    if (authError || !authData.user) {
      return respond({ error: "Invalid or expired session." }, 401);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    const { data: callerProfile, error: callerError } =
      await supabaseAdmin
        .from("profiles")
        .select("role")
        .eq("id", authData.user.id)
        .single();

    if (callerError || callerProfile?.role !== "admin") {
      return respond({ error: "Administrator access required." }, 403);
    }

    const body = await req.json();
    const userId = body.userId;
    const newPassword = body.newPassword;

    if (
      typeof userId !== "string" ||
      typeof newPassword !== "string" ||
      newPassword.length < 8 ||
      newPassword.length > 72
    ) {
      return respond({
        error: "A valid employee and password of 8 to 72 characters are required."
      }, 400);
    }

    const { data: employee, error: employeeError } =
      await supabaseAdmin
        .from("profiles")
        .select("id, role")
        .eq("id", userId)
        .single();

    if (
      employeeError ||
      !employee ||
      employee.role !== "employee"
    ) {
      return respond({ error: "Employee account not found." }, 404);
    }

    const { error: updateError } =
      await supabaseAdmin.auth.admin.updateUserById(userId, {
        password: newPassword
      });

    if (updateError) {
      return respond({ error: updateError.message }, 400);
    }

    return respond({ success: true });
  } catch (error) {
    console.error("Admin password reset error:", error);

    return respond({
      error: "An unexpected error occurred while resetting the password."
    }, 500);
  }
});
