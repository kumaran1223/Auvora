"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function DiagnosticPage() {
  const [clientUserId, setClientUserId] = useState<string | null>("loading...");
  const [serverUserId, setServerUserId] = useState<string | null>("loading...");
  const [timestamp, setTimestamp] = useState<string>("");

  useEffect(() => {
    async function fetchData() {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      
      setClientUserId(userData?.user?.id || "null");

      const res = await fetch("/api/auth-debug?probe=" + Date.now());
      const data = await res.json();
      setServerUserId(data.user_id || "null");
      setTimestamp(new Date().toISOString());
    }
    fetchData();
  }, []);

  return (
    <div style={{ padding: "20px" }}>
      <h1>Auth Diagnostic</h1>
      <div id="diag-client-id">{clientUserId}</div>
      <div id="diag-server-id">{serverUserId}</div>
      <div id="diag-timestamp">{timestamp}</div>
    </div>
  );
}

