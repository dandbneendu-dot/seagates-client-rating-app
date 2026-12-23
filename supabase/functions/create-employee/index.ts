
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(
  body: Record<string, unknown>,
  status = 200
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req: Request) => {
  // Handle browser preflight requests.
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return response({ error: "Method not allowed." }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Missing Supabase server environment variables.");
      return response(
        { error: "Server configuration error." },
        500
      );
    }

    const supabaseAdmin = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    const body = await req.json();

    const fullName =
      typeof body.fullName === "string"
        ? body.fullName.trim()
        : "";

    const username =
      typeof body.username === "string"
        ? body.username.trim().toLowerCase()
        : "";

    const password =
      typeof body.password === "string"
        ? body.password
        : "";

    // Validate the employee's details.
    if (fullName.length < 2 || fullName.length > 100) {
      return response(
        { error: "Please enter a valid full name." },
        400
      );
    }

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      return response(
        {
          error:
            "Username must be 3-20 characters and contain only letters, numbers or underscores.",
        },
        400
      );
    }

    if (password.length < 8) {
      return response(
        { error: "Password must contain at least 8 characters." },
        400
      );
    }

    // Check whether the username is already registered.
    const { data: existingProfile, error: lookupError } =
      await supabaseAdmin
        .from("profiles")
        .select("id")
        .ilike("username", username)
        .maybeSingle();

    if (lookupError) {
      console.error("Username lookup failed:", lookupError.message);
      return response(
        { error: "Could not check username availability." },
        500
      );
    }

    if (existingProfile) {
      return response(
        {
          error:
            "This username is already taken. Please choose another username.",
        },
        409
      );
    }

    // Create an internal login email from the username.
    // Employees do not need to provide a real email address.
    const email = `${username}@seagates-login.invalid`;

    // Create the account using Supabase Admin.
    // Email confirmation is enabled automatically.
    // The database trigger creates the employee profile with role "employee".
    const { data, error: createError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          username,
        },
      });

    if (createError) {
      console.error("Account creation failed:", createError.message);

      const errorMessage = createError.message.toLowerCase();

      if (
        errorMessage.includes("already") ||
        errorMessage.includes("duplicate") ||
        errorMessage.includes("unique")
      ) {
        return response(
          {
            error:
              "This username is already taken. Please choose another username.",
          },
          409
        );
      }

      return response(
        { error: "Could not create the employee account." },
        400
      );
    }

    return response({
      success: true,
      message: "Employee account created successfully.",
      userId: data.user.id,
    });
  } catch (error) {
    console.error("Unexpected function error:", error);

    return response(
      { error: "An unexpected server error occurred." },
      500
    );
  }
});
